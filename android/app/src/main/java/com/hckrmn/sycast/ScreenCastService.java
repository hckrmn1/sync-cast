package com.hckrmn.sycast;

import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.projection.MediaProjection;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;

import org.json.JSONObject;
import org.webrtc.AudioSource;
import org.webrtc.AudioTrack;
import org.webrtc.DataChannel;
import org.webrtc.DefaultVideoDecoderFactory;
import org.webrtc.DefaultVideoEncoderFactory;
import org.webrtc.EglBase;
import org.webrtc.IceCandidate;
import org.webrtc.MediaConstraints;
import org.webrtc.MediaStream;
import org.webrtc.PeerConnection;
import org.webrtc.PeerConnectionFactory;
import org.webrtc.RtpParameters;
import org.webrtc.RtpReceiver;
import org.webrtc.RtpSender;
import org.webrtc.ScreenCapturerAndroid;
import org.webrtc.SdpObserver;
import org.webrtc.SessionDescription;
import org.webrtc.SurfaceTextureHelper;
import org.webrtc.VideoCapturer;
import org.webrtc.VideoSource;
import org.webrtc.VideoTrack;
import org.webrtc.audio.JavaAudioDeviceModule;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.WebSocket;
import okhttp3.WebSocketListener;

public class ScreenCastService extends Service {
    public static final String EXTRA_RESULT_CODE = "resultCode";
    public static final String EXTRA_RESULT_DATA = "resultData";
    public static final String EXTRA_ROOM_CODE = "roomCode";
    private static final String CHANNEL_ID = "sycast_screencast_channel";

    private EglBase eglBase;
    private PeerConnectionFactory factory;
    private VideoCapturer capturer;
    private SurfaceTextureHelper surfaceHelper;
    private VideoSource videoSource;
    private VideoTrack videoTrack;
    private AudioSource audioSource;
    private AudioTrack audioTrack;

    private OkHttpClient httpClient;
    private WebSocket webSocket;
    private String peerId;
    private final Map<String, PeerConnection> peers = new ConcurrentHashMap<>();
    private final Handler heartbeatHandler = new Handler(Looper.getMainLooper());

    @Override
    public void onCreate() {
        super.onCreate();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                    CHANNEL_ID,
                    "SyCast Proyección de Pantalla",
                    NotificationManager.IMPORTANCE_LOW
            );
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) return START_NOT_STICKY;

        String roomCode = intent.getStringExtra(EXTRA_ROOM_CODE);
        int resultCode = intent.getIntExtra(EXTRA_RESULT_CODE, Activity.RESULT_CANCELED);
        Intent resultData = intent.getParcelableExtra(EXTRA_RESULT_DATA);

        if (roomCode == null || resultData == null) {
            stopSelf();
            return START_NOT_STICKY;
        }

        peerId = "synccast-" + roomCode;
        mostrarNotificacion(roomCode);
        iniciarWebRTC(resultCode, resultData);
        // Pequeña espera para asegurar que el Peer del WebView se haya liberado
        heartbeatHandler.postDelayed(this::conectarPeerJS, 600);

        return START_NOT_STICKY;
    }

    private void mostrarNotificacion(String roomCode) {
        Intent openIntent = new Intent(this, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(
                this, 0, openIntent, PendingIntent.FLAG_IMMUTABLE
        );

        Notification.Builder b = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new Notification.Builder(this, CHANNEL_ID)
                : new Notification.Builder(this);

        Notification notif = b
                .setContentTitle("SyCast transmitiendo en vivo")
                .setContentText("Sala: " + roomCode + " · sycast.vercel.app/" + roomCode)
                .setSmallIcon(android.R.drawable.presence_video_online)
                .setContentIntent(pi)
                .setOngoing(true)
                .build();

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(2, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION);
        } else {
            startForeground(2, notif);
        }
    }

    private void iniciarWebRTC(int resultCode, Intent resultData) {
        PeerConnectionFactory.initialize(
                PeerConnectionFactory.InitializationOptions.builder(this).createInitializationOptions()
        );

        eglBase = EglBase.create();
        JavaAudioDeviceModule adm = JavaAudioDeviceModule.builder(this).createAudioDeviceModule();

        factory = PeerConnectionFactory.builder()
                .setAudioDeviceModule(adm)
                .setVideoEncoderFactory(new DefaultVideoEncoderFactory(eglBase.getEglBaseContext(), true, true))
                .setVideoDecoderFactory(new DefaultVideoDecoderFactory(eglBase.getEglBaseContext()))
                .createPeerConnectionFactory();
        adm.release();

        capturer = new ScreenCapturerAndroid(resultData, new MediaProjection.Callback() {
            @Override
            public void onStop() {
                stopSelf();
            }
        });

        surfaceHelper = SurfaceTextureHelper.create("SyCastCapture", eglBase.getEglBaseContext());
        videoSource = factory.createVideoSource(capturer.isScreencast());
        capturer.initialize(surfaceHelper, this, videoSource.getCapturerObserver());
        capturer.startCapture(720, 1280, 30);

        videoTrack = factory.createVideoTrack("SYCAST_VIDEO", videoSource);
        audioSource = factory.createAudioSource(new MediaConstraints());
        audioTrack = factory.createAudioTrack("SYCAST_AUDIO", audioSource);
    }

    private void conectarPeerJS() {
        httpClient = new OkHttpClient();
        String wsUrl = "wss://0.peerjs.com/peerjs?key=peerjs&id=" + peerId + "&token=sycast123";
        Request req = new Request.Builder().url(wsUrl).build();

        webSocket = httpClient.newWebSocket(req, new WebSocketListener() {
            @Override
            public void onOpen(WebSocket ws, Response response) {
                programarHeartbeat();
            }

            @Override
            public void onMessage(WebSocket ws, String text) {
                manejarMensajePeerJS(text);
            }
        });
    }

    private void programarHeartbeat() {
        heartbeatHandler.postDelayed(new Runnable() {
            @Override
            public void run() {
                if (webSocket != null) {
                    webSocket.send("{\"type\":\"HEARTBEAT\"}");
                    heartbeatHandler.postDelayed(this, 20000);
                }
            }
        }, 20000);
    }

    private void manejarMensajePeerJS(String text) {
        try {
            JSONObject msg = new JSONObject(text);
            String type = msg.optString("type");
            String src = msg.optString("src");
            JSONObject payload = msg.optJSONObject("payload");

            if ("OFFER".equals(type) && src != null && !src.isEmpty()) {
                if (!peers.containsKey(src)) {
                    llamarEspectador(src);
                }
            } else if ("ANSWER".equals(type) && payload != null) {
                PeerConnection pc = peers.get(src);
                JSONObject sdpObj = payload.optJSONObject("sdp");
                if (pc != null && sdpObj != null) {
                    SessionDescription sdp = new SessionDescription(
                            SessionDescription.Type.ANSWER, sdpObj.optString("sdp")
                    );
                    pc.setRemoteDescription(new SimpleSdpObserver(), sdp);
                }
            } else if ("CANDIDATE".equals(type) && payload != null) {
                PeerConnection pc = peers.get(src);
                JSONObject candObj = payload.optJSONObject("candidate");
                if (pc != null && candObj != null) {
                    IceCandidate cand = new IceCandidate(
                            candObj.optString("sdpMid"),
                            candObj.optInt("sdpMLineIndex"),
                            candObj.optString("candidate")
                    );
                    pc.addIceCandidate(cand);
                }
            }
        } catch (Exception ignored) {
        }
    }

    private void llamarEspectador(String viewerId) {
        List<PeerConnection.IceServer> ice = Collections.singletonList(
                PeerConnection.IceServer.builder("stun:stun.l.google.com:19302").createIceServer()
        );
        PeerConnection.RTCConfiguration cfg = new PeerConnection.RTCConfiguration(ice);
        String connId = "mc_" + UUID.randomUUID().toString().substring(0, 8);

        final RtpSender[] videoSenderHolder = new RtpSender[1];

        PeerConnection pc = factory.createPeerConnection(cfg, new PeerConnection.Observer() {
            @Override public void onSignalingChange(PeerConnection.SignalingState s) {}
            @Override
            public void onIceConnectionChange(PeerConnection.IceConnectionState s) {
                if (s == PeerConnection.IceConnectionState.CONNECTED && videoSenderHolder[0] != null) {
                    try {
                        RtpParameters params = videoSenderHolder[0].getParameters();
                        if (params.encodings != null && !params.encodings.isEmpty()) {
                            params.encodings.get(0).maxBitrateBps = 2_500_000;
                            params.encodings.get(0).minBitrateBps = 600_000;
                            params.encodings.get(0).maxFramerate = 30;
                            params.degradationPreference = RtpParameters.DegradationPreference.MAINTAIN_FRAMERATE;
                            videoSenderHolder[0].setParameters(params);
                        }
                    } catch (Exception ignored) {
                    }
                }
            }
            @Override public void onIceConnectionReceivingChange(boolean b) {}
            @Override public void onIceGatheringChange(PeerConnection.IceGatheringState s) {}
            @Override public void onIceCandidatesRemoved(IceCandidate[] iceCandidates) {}
            @Override public void onAddStream(MediaStream mediaStream) {}
            @Override public void onRemoveStream(MediaStream mediaStream) {}
            @Override public void onDataChannel(DataChannel dataChannel) {}
            @Override public void onRenegotiationNeeded() {}
            @Override public void onAddTrack(RtpReceiver rtpReceiver, MediaStream[] mediaStreams) {}

            @Override
            public void onIceCandidate(IceCandidate c) {
                try {
                    JSONObject candJson = new JSONObject();
                    candJson.put("candidate", c.sdp);
                    candJson.put("sdpMid", c.sdpMid);
                    candJson.put("sdpMLineIndex", c.sdpMLineIndex);

                    JSONObject payload = new JSONObject();
                    payload.put("type", "media");
                    payload.put("connectionId", connId);
                    payload.put("candidate", candJson);

                    JSONObject out = new JSONObject();
                    out.put("type", "CANDIDATE");
                    out.put("dst", viewerId);
                    out.put("payload", payload);
                    if (webSocket != null) webSocket.send(out.toString());
                } catch (Exception ignored) {
                }
            }
        });

        if (pc == null) return;
        peers.put(viewerId, pc);

        List<String> streamIds = Collections.singletonList("sycast_stream");
        if (videoTrack != null) {
            videoSenderHolder[0] = pc.addTrack(videoTrack, streamIds);
        }
        if (audioTrack != null) {
            pc.addTrack(audioTrack, streamIds);
        }

        pc.createOffer(new SimpleSdpObserver() {
            @Override
            public void onCreateSuccess(SessionDescription sdp) {
                pc.setLocalDescription(new SimpleSdpObserver(), sdp);
                try {
                    JSONObject sdpJson = new JSONObject();
                    sdpJson.put("type", "offer");
                    sdpJson.put("sdp", sdp.description);

                    JSONObject payload = new JSONObject();
                    payload.put("type", "media");
                    payload.put("connectionId", connId);
                    payload.put("sdp", sdpJson);

                    JSONObject out = new JSONObject();
                    out.put("type", "OFFER");
                    out.put("dst", viewerId);
                    out.put("payload", payload);
                    if (webSocket != null) webSocket.send(out.toString());
                } catch (Exception ignored) {
                }
            }
        }, new MediaConstraints());
    }

    @Override
    public void onDestroy() {
        heartbeatHandler.removeCallbacksAndMessages(null);
        if (webSocket != null) webSocket.close(1000, "closed");
        for (PeerConnection pc : peers.values()) {
            pc.close();
        }
        peers.clear();
        try {
            if (capturer != null) capturer.stopCapture();
        } catch (Exception ignored) {
        }
        if (capturer != null) capturer.dispose();
        if (surfaceHelper != null) surfaceHelper.dispose();
        if (videoSource != null) videoSource.dispose();
        if (audioSource != null) audioSource.dispose();
        if (eglBase != null) eglBase.release();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private static class SimpleSdpObserver implements SdpObserver {
        @Override public void onCreateSuccess(SessionDescription sdp) {}
        @Override public void onSetSuccess() {}
        @Override public void onCreateFailure(String s) {}
        @Override public void onSetFailure(String s) {}
    }
}
