package com.hckrmn.sycast;

import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Point;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioPlaybackCaptureConfiguration;
import android.media.AudioRecord;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.view.Display;
import android.view.Surface;
import android.view.WindowManager;
import android.widget.Toast;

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
import org.webrtc.SdpObserver;
import org.webrtc.SessionDescription;
import org.webrtc.SurfaceTextureHelper;
import org.webrtc.VideoSource;
import org.webrtc.VideoTrack;
import org.webrtc.audio.JavaAudioDeviceModule;

import java.nio.ByteBuffer;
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
    private static final int SAMPLE_RATE = 24000;

    private EglBase eglBase;
    private PeerConnectionFactory factory;
    private MediaProjection mediaProjection;
    private VirtualDisplay virtualDisplay;
    private SurfaceTextureHelper surfaceHelper;
    private Surface captureSurface;
    private VideoSource videoSource;
    private VideoTrack videoTrack;
    private AudioSource audioSource;
    private AudioTrack audioTrack;

    private volatile boolean capturandoAudio = false;
    private AudioRecord internalAudioRecord;
    private Thread audioThread;

    private OkHttpClient httpClient;
    private WebSocket webSocket;
    private String peerId;
    private final Map<String, PeerConnection> peers = new ConcurrentHashMap<>();
    private final Map<String, DataChannel> audioChannels = new ConcurrentHashMap<>();
    private final Handler heartbeatHandler = new Handler(Looper.getMainLooper());
    private int currentWidth = 540;
    private int currentHeight = 960;
    private int currentDpi = 240;
    private DisplayManager displayManager;
    private DisplayManager.DisplayListener displayListener;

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
        try {
            mostrarNotificacion(roomCode);
            iniciarWebRTC(resultCode, resultData);
            heartbeatHandler.postDelayed(this::conectarPeerJS, 600);
        } catch (Throwable t) {
            new Handler(Looper.getMainLooper()).post(() ->
                    Toast.makeText(getApplicationContext(),
                            "Error captura: " + t.getMessage(), Toast.LENGTH_LONG).show()
            );
            stopSelf();
        }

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
                .setContentTitle("SyCast transmitiendo juego/pantalla")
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

        MediaProjectionManager mpm = (MediaProjectionManager)
                getSystemService(Context.MEDIA_PROJECTION_SERVICE);
        if (mpm == null) {
            stopSelf();
            return;
        }

        mediaProjection = mpm.getMediaProjection(resultCode, resultData);
        if (mediaProjection == null) {
            stopSelf();
            return;
        }

        mediaProjection.registerCallback(new MediaProjection.Callback() {
            @Override
            public void onStop() {
                stopSelf();
            }
        }, new Handler(Looper.getMainLooper()));

        displayManager = (DisplayManager) getSystemService(Context.DISPLAY_SERVICE);
        boolean isLandscape = esHorizontal();
        currentWidth = isLandscape ? 960 : 540;
        currentHeight = isLandscape ? 540 : 960;
        currentDpi = getResources().getDisplayMetrics().densityDpi;

        surfaceHelper = SurfaceTextureHelper.create("SyCastCapture", eglBase.getEglBaseContext());
        surfaceHelper.setTextureSize(currentWidth, currentHeight);
        videoSource = factory.createVideoSource(true);
        videoSource.adaptOutputFormat(currentWidth, currentHeight, 30);
        videoSource.getCapturerObserver().onCapturerStarted(true);
        surfaceHelper.startListening(frame -> videoSource.getCapturerObserver().onFrameCaptured(frame));

        captureSurface = new Surface(surfaceHelper.getSurfaceTexture());
        virtualDisplay = mediaProjection.createVirtualDisplay(
                "SyCastDisplay",
                currentWidth,
                currentHeight,
                currentDpi,
                DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
                captureSurface,
                null,
                null
        );

        displayListener = new DisplayManager.DisplayListener() {
            @Override public void onDisplayAdded(int displayId) {}
            @Override public void onDisplayRemoved(int displayId) {}
            @Override
            public void onDisplayChanged(int displayId) {
                if (displayId == Display.DEFAULT_DISPLAY) {
                    verificarOrientacion();
                }
            }
        };
        if (displayManager != null) {
            displayManager.registerDisplayListener(displayListener, new Handler(Looper.getMainLooper()));
        }

        // Chequeo cada 500ms por si YouTube/juegos fuerzan rotación sin disparar onDisplayChanged
        heartbeatHandler.postDelayed(new Runnable() {
            @Override
            public void run() {
                verificarOrientacion();
                heartbeatHandler.postDelayed(this, 500);
            }
        }, 500);

        videoTrack = factory.createVideoTrack("SYCAST_VIDEO", videoSource);
        audioSource = factory.createAudioSource(new MediaConstraints());
        audioTrack = factory.createAudioTrack("SYCAST_AUDIO", audioSource);

        iniciarCapturaAudioInterno();
    }

    private void verificarOrientacion() {
        boolean land = esHorizontal();
        int w = land ? 960 : 540;
        int h = land ? 540 : 960;
        if (w != currentWidth || h != currentHeight) {
            currentWidth = w;
            currentHeight = h;
            if (surfaceHelper != null) surfaceHelper.setTextureSize(w, h);
            if (videoSource != null) videoSource.adaptOutputFormat(w, h, 30);
            if (virtualDisplay != null) virtualDisplay.resize(w, h, currentDpi);
        }
    }

    private boolean esHorizontal() {
        WindowManager wm = (WindowManager) getSystemService(Context.WINDOW_SERVICE);
        if (wm == null) return false;
        Display d = wm.getDefaultDisplay();
        if (d == null) return false;
        Point size = new Point();
        d.getRealSize(size);
        return size.x > size.y;
    }

    private void iniciarCapturaAudioInterno() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q || mediaProjection == null) {
            return;
        }
        if (checkSelfPermission(android.Manifest.permission.RECORD_AUDIO)
                != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            return;
        }
        try {
            AudioPlaybackCaptureConfiguration config = new AudioPlaybackCaptureConfiguration.Builder(mediaProjection)
                    .addMatchingUsage(AudioAttributes.USAGE_GAME)
                    .addMatchingUsage(AudioAttributes.USAGE_MEDIA)
                    .addMatchingUsage(AudioAttributes.USAGE_UNKNOWN)
                    .build();

            AudioFormat format = new AudioFormat.Builder()
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setSampleRate(SAMPLE_RATE)
                    .setChannelMask(AudioFormat.CHANNEL_IN_MONO)
                    .build();

            int minBuf = AudioRecord.getMinBufferSize(
                    SAMPLE_RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT
            );
            int bufSize = Math.max(minBuf, 4096);

            internalAudioRecord = new AudioRecord.Builder()
                    .setAudioFormat(format)
                    .setBufferSizeInBytes(bufSize)
                    .setAudioPlaybackCaptureConfig(config)
                    .build();

            if (internalAudioRecord.getState() != AudioRecord.STATE_INITIALIZED) {
                return;
            }

            capturandoAudio = true;
            internalAudioRecord.startRecording();

            audioThread = new Thread(() -> {
                byte[] buffer = new byte[960]; // 20ms @ 24kHz mono 16-bit
                while (capturandoAudio && !Thread.currentThread().isInterrupted()) {
                    int read = internalAudioRecord.read(buffer, 0, buffer.length);
                    if (read > 0 && !audioChannels.isEmpty()) {
                        for (DataChannel dc : audioChannels.values()) {
                            if (dc.state() == DataChannel.State.OPEN) {
                                ByteBuffer bb = ByteBuffer.allocateDirect(read);
                                bb.put(buffer, 0, read);
                                bb.flip();
                                dc.send(new DataChannel.Buffer(bb, true));
                            }
                        }
                    }
                }
            }, "SyCastInternalAudio");
            audioThread.start();
        } catch (Exception ignored) {
        }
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
                            params.encodings.get(0).maxBitrateBps = 1_500_000;
                            params.encodings.get(0).minBitrateBps = 400_000;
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

        // Canal de datos para audio interno del juego (PCM 24kHz)
        DataChannel.Init dcInit = new DataChannel.Init();
        dcInit.ordered = false;
        dcInit.maxRetransmits = 0;
        DataChannel audioDc = pc.createDataChannel("sycast_audio", dcInit);
        if (audioDc != null) {
            audioChannels.put(viewerId, audioDc);
        }

        List<String> streamIds = Collections.singletonList("sycast_stream");
        if (videoTrack != null) {
            videoSenderHolder[0] = pc.addTrack(videoTrack, streamIds);
        }
        // Si no hay audio interno disponible (< Android 10), enviar micrófono
        if (audioTrack != null && !capturandoAudio) {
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
        capturandoAudio = false;
        if (audioThread != null) audioThread.interrupt();
        try {
            if (internalAudioRecord != null) {
                internalAudioRecord.stop();
                internalAudioRecord.release();
            }
        } catch (Exception ignored) {
        }
        heartbeatHandler.removeCallbacksAndMessages(null);
        if (webSocket != null) webSocket.close(1000, "closed");
        for (DataChannel dc : audioChannels.values()) {
            dc.close();
        }
        audioChannels.clear();
        for (PeerConnection pc : peers.values()) {
            pc.close();
        }
        peers.clear();
        if (displayManager != null && displayListener != null) {
            displayManager.unregisterDisplayListener(displayListener);
        }
        if (virtualDisplay != null) virtualDisplay.release();
        if (captureSurface != null) captureSurface.release();
        if (mediaProjection != null) mediaProjection.stop();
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
