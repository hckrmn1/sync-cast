export type Lang = "es" | "en" | "zh" | "pt" | "ru";

export const LANG_LABELS: Record<Lang, string> = {
  es: "ES · Español",
  en: "EN · English",
  zh: "ZH · 中文",
  pt: "PT · Português",
  ru: "RU · Русский",
};

export interface Translations {
  badge: string;
  subtitle: string;
  hostTitle: string;
  hostDesc: string;
  hostCta: string;
  joinTitle: string;
  joinDesc: string;
  joinBtn: string;
  donateBtn: string;
  encrypted: string;
  donateTitle: string;
  donateDesc: string;
  close: string;
  // Host
  backHome: string;
  studioTitle: string;
  connected: string;
  micOn: string;
  micOff: string;
  roomCode: string;
  copyLink: string;
  copied: string;
  whatToStream: string;
  srcScreen: string;
  srcScreenDesc: string;
  srcVideo: string;
  srcVideoDesc: string;
  srcSlides: string;
  srcSlidesDesc: string;
  srcCam: string;
  srcCamDesc: string;
  switchCamFront: string;
  switchCamBack: string;
  howToStart: string;
  step1: string;
  step2: string;
  step3: string;
  prevSlide: string;
  nextSlide: string;
  // Viewer
  leaveRoom: string;
  room: string;
  soundOn: string;
  muted: string;
  fullscreen: string;
  rotate: string;
  stretch: string;
  original: string;
  hide: string;
  exit: string;
  tapToPlay: string;
  waitingDesc: string;
  tipFullscreen: string;
  guideMobileTitle: string;
  guideMobile1: string;
  guideMobile2: string;
  guideMobile3: string;
  guidePcTitle: string;
  guidePc1: string;
  guidePc2: string;
  guidePc3: string;
}

export const TRANSLATIONS: Record<Lang, Translations> = {
  es: {
    badge: "WebRTC en Tiempo Real · Sin Cables",
    subtitle:
      "Transmite la pantalla de tu celular o PC, películas locales con su audio original o diapositivas para que todos los conectados lo vean y escuchen al mismo tiempo.",
    hostTitle: "Transmitir (Emisor)",
    hostDesc:
      "Crea una sala con código QR y comparte pantalla, video local, diapositivas y micrófono en vivo.",
    hostCta: "Crear Sala Ahora",
    joinTitle: "Unirse (Espectador)",
    joinDesc:
      "Ingresa el código de la sala o escanea el QR del emisor para ver y escuchar en vivo.",
    joinBtn: "Entrar",
    donateBtn: "Apoyar a SyCast (Donaciones)",
    encrypted: "Conexión cifrada P2P",
    donateTitle: "Apoya el desarrollo de SyCast",
    donateDesc:
      "Tu aporte ayuda a mantener SyCast gratuito, sin publicidad y a seguir creando nuevas herramientas multiplataforma.",
    close: "Cerrar",
    backHome: "← Volver al inicio",
    studioTitle: "Estudio de Transmisión",
    connected: "conectados",
    micOn: "Micrófono ON",
    micOff: "Activar Micrófono",
    roomCode: "Código de Sala",
    copyLink: "Copiar enlace de invitación",
    copied: "Enlace copiado",
    whatToStream: "¿Qué deseas transmitir?",
    srcScreen: "Pantalla o Aplicación",
    srcScreenDesc: "Comparte tu pantalla y audio",
    srcVideo: "Película / Video Local",
    srcVideoDesc: "Directo del archivo con audio",
    srcSlides: "Diapositivas / Imágenes",
    srcSlidesDesc: "Selecciona varias imágenes",
    srcCam: "Cámara en Vivo (Live Cam)",
    srcCamDesc: "Transmite desde la cámara del móvil o PC",
    switchCamFront: "Cambiar a cámara Frontal",
    switchCamBack: "Cambiar a cámara Trasera",
    howToStart: "¿Cómo empezar a transmitir?",
    step1: "1. Escanea el código QR o comparte el enlace con los demás dispositivos.",
    step2: "2. Elige una opción a la izquierda: Pantalla, Película/Video, Diapositivas o Cámara.",
    step3: "3. Si deseas hablar en vivo, presiona Activar Micrófono arriba a la derecha.",
    prevSlide: "Anterior",
    nextSlide: "Siguiente",
    leaveRoom: "← Salir de la sala",
    room: "Sala",
    soundOn: "Sonido ON",
    muted: "Silenciado",
    fullscreen: "Pantalla completa",
    rotate: "Girar",
    stretch: "Estirar",
    original: "Original",
    hide: "Ocultar",
    exit: "Salir",
    tapToPlay: "▶ Tocar para activar video y sonido",
    waitingDesc:
      "Cuando el emisor elija qué transmitir (pantalla, película o diapositivas), aparecerá aquí automáticamente.",
    tipFullscreen:
      "💡 Recomendación: Presiona siempre el botón verde Pantalla completa para usar zoom, giro y encuadre.",
    guideMobileTitle: "En Pantalla Completa — Celular (Android / iPhone)",
    guideMobile1: "2 dedos (pellizco + arrastrar): zoom y movimiento simultáneo.",
    guideMobile2: "1 dedo (arrastrar): mueve el video libremente.",
    guideMobile3: "1 toque o botón Ocultar: muestra/oculta Girar, Estirar y Audio.",
    guidePcTitle: "En Pantalla Completa — PC / Laptop",
    guidePc1: "Rueda del mouse: acerca o aleja el zoom (hasta 4x).",
    guidePc2: "Clic + arrastrar: mueve el encuadre a tu gusto.",
    guidePc3: "1 clic o botón Ocultar: muestra/oculta los controles flotantes.",
  },
  en: {
    badge: "Real-Time WebRTC · Wireless",
    subtitle:
      "Stream your phone or PC screen, local movies with original audio, slides, or live camera so everyone connected sees and hears at the same time.",
    hostTitle: "Broadcast (Host)",
    hostDesc:
      "Create a room with a QR code and share screen, local video, slides, camera, and live mic.",
    hostCta: "Create Room Now",
    joinTitle: "Join (Viewer)",
    joinDesc:
      "Enter the room code or scan the host QR code to watch and listen live.",
    joinBtn: "Join",
    donateBtn: "Support SyCast (Donate)",
    encrypted: "Encrypted P2P Connection",
    donateTitle: "Support SyCast Development",
    donateDesc:
      "Your support helps keep SyCast free, ad-free, and enables new cross-platform tools.",
    close: "Close",
    backHome: "← Back to home",
    studioTitle: "Broadcast Studio",
    connected: "connected",
    micOn: "Mic ON",
    micOff: "Enable Mic",
    roomCode: "Room Code",
    copyLink: "Copy invite link",
    copied: "Link copied",
    whatToStream: "What do you want to stream?",
    srcScreen: "Screen or App",
    srcScreenDesc: "Share your screen and audio",
    srcVideo: "Local Movie / Video",
    srcVideoDesc: "Direct from file with audio",
    srcSlides: "Slides / Images",
    srcSlidesDesc: "Select multiple images",
    srcCam: "Live Camera (Live Cam)",
    srcCamDesc: "Stream from phone or PC camera",
    switchCamFront: "Switch to Front Camera",
    switchCamBack: "Switch to Back Camera",
    howToStart: "How to start broadcasting?",
    step1: "1. Scan the QR code or share the link with other devices.",
    step2: "2. Choose a source on the left: Screen, Movie/Video, Slides, or Camera.",
    step3: "3. To speak live, press Enable Mic at the top right.",
    prevSlide: "Previous",
    nextSlide: "Next",
    leaveRoom: "← Leave room",
    room: "Room",
    soundOn: "Sound ON",
    muted: "Muted",
    fullscreen: "Fullscreen",
    rotate: "Rotate",
    stretch: "Stretch",
    original: "Original",
    hide: "Hide",
    exit: "Exit",
    tapToPlay: "▶ Tap to enable video and sound",
    waitingDesc:
      "Once the host selects a source (screen, movie, or slides), it will appear here automatically.",
    tipFullscreen:
      "💡 Tip: Always press the green Fullscreen button to use zoom, rotate, and pan.",
    guideMobileTitle: "In Fullscreen — Mobile (Android / iPhone)",
    guideMobile1: "2 fingers (pinch + drag): zoom and move simultaneously.",
    guideMobile2: "1 finger (drag): move the video freely.",
    guideMobile3: "1 tap or Hide button: show/hide Rotate, Stretch, and Audio.",
    guidePcTitle: "In Fullscreen — PC / Laptop",
    guidePc1: "Mouse wheel: zoom in or out (up to 4x).",
    guidePc2: "Click + drag: move the frame freely.",
    guidePc3: "1 click or Hide button: show/hide floating controls.",
  },
  zh: {
    badge: "实时 WebRTC · 无线投屏",
    subtitle:
      "实时投屏手机或电脑屏幕、本地电影（含原声）、幻灯片或摄像头，让所有连接的设备同步观看和收听。",
    hostTitle: "发起直播（主播）",
    hostDesc: "生成二维码房间，共享屏幕、本地视频、幻灯片、摄像头和实时麦克风。",
    hostCta: "立即创建房间",
    joinTitle: "加入观看（观众）",
    joinDesc: "输入房间代码或扫描主播二维码即可实时观看和收听。",
    joinBtn: "进入",
    donateBtn: "支持 SyCast（赞赏）",
    encrypted: "P2P 加密连接",
    donateTitle: "支持 SyCast 开发",
    donateDesc: "您的支持有助于保持 SyCast 免费、无广告，并持续推出更多跨平台工具。",
    close: "关闭",
    backHome: "← 返回首页",
    studioTitle: "直播控制台",
    connected: "人已连接",
    micOn: "麦克风已开",
    micOff: "开启麦克风",
    roomCode: "房间代码",
    copyLink: "复制邀请链接",
    copied: "链接已复制",
    whatToStream: "您想传输什么内容？",
    srcScreen: "屏幕或应用",
    srcScreenDesc: "共享屏幕和系统音频",
    srcVideo: "本地电影 / 视频",
    srcVideoDesc: "直接读取文件并保留原声",
    srcSlides: "幻灯片 / 图片",
    srcSlidesDesc: "选择多张图片演示",
    srcCam: "实时摄像头 (Live Cam)",
    srcCamDesc: "使用手机或电脑摄像头直播",
    switchCamFront: "切换至前置摄像头",
    switchCamBack: "切换至后置摄像头",
    howToStart: "如何开始直播？",
    step1: "1. 让其他设备扫描二维码或打开邀请链接。",
    step2: "2. 在左侧选择来源：屏幕、电影/视频、幻灯片或摄像头。",
    step3: "3. 如需实时语音讲解，请点击右上角开启麦克风。",
    prevSlide: "上一页",
    nextSlide: "下一页",
    leaveRoom: "← 退出房间",
    room: "房间",
    soundOn: "声音开启",
    muted: "已静音",
    fullscreen: "全屏",
    rotate: "旋转",
    stretch: "拉伸",
    original: "原比例",
    hide: "隐藏",
    exit: "退出",
    tapToPlay: "▶ 点击开启画面和声音",
    waitingDesc: "当主播选择传输内容（屏幕、电影或幻灯片）后，画面将自动显示。",
    tipFullscreen: "💡 提示：请点击绿色“全屏”按钮以使用缩放、旋转和自由拖动功能。",
    guideMobileTitle: "全屏模式 — 手机 (Android / iPhone)",
    guideMobile1: "双指（捏合 + 拖动）：同时缩放并移动画面。",
    guideMobile2: "单指（拖动）：自由移动画面位置。",
    guideMobile3: "单击或点“隐藏”：显示/隐藏旋转、拉伸和声音控制。",
    guidePcTitle: "全屏模式 — 电脑 / 笔记本",
    guidePc1: "鼠标滚轮：放大或缩小画面（最高 4x）。",
    guidePc2: "按住左键拖动：自由移动画面。",
    guidePc3: "单击或点“隐藏”：显示/隐藏悬浮控制栏。",
  },
  pt: {
    badge: "WebRTC em Tempo Real · Sem Cabos",
    subtitle:
      "Transmita a tela do celular ou PC, filmes locais com áudio original, slides ou câmera ao vivo para todos verem e ouvirem juntos.",
    hostTitle: "Transmitir (Emissor)",
    hostDesc:
      "Crie uma sala com QR Code e compartilhe tela, vídeo local, slides, câmera e microfone ao vivo.",
    hostCta: "Criar Sala Agora",
    joinTitle: "Entrar (Espectador)",
    joinDesc:
      "Digite o código da sala ou escaneie o QR Code do emissor para assistir ao vivo.",
    joinBtn: "Entrar",
    donateBtn: "Apoiar o SyCast (Doações)",
    encrypted: "Conexão P2P Criptografada",
    donateTitle: "Apoie o desenvolvimento do SyCast",
    donateDesc:
      "Sua contribuição ajuda a manter o SyCast gratuito, sem anúncios e em constante evolução.",
    close: "Fechar",
    backHome: "← Voltar ao início",
    studioTitle: "Estúdio de Transmissão",
    connected: "conectados",
    micOn: "Microfone ON",
    micOff: "Ativar Microfone",
    roomCode: "Código da Sala",
    copyLink: "Copiar link de convite",
    copied: "Link copiado",
    whatToStream: "O que deseja transmitir?",
    srcScreen: "Tela ou Aplicativo",
    srcScreenDesc: "Compartilhe tela e áudio",
    srcVideo: "Filme / Vídeo Local",
    srcVideoDesc: "Direto do arquivo com áudio",
    srcSlides: "Slides / Imagens",
    srcSlidesDesc: "Selecione várias imagens",
    srcCam: "Câmera ao Vivo (Live Cam)",
    srcCamDesc: "Transmita da câmera do celular ou PC",
    switchCamFront: "Mudar para câmera Frontal",
    switchCamBack: "Mudar para câmera Traseira",
    howToStart: "Como começar a transmitir?",
    step1: "1. Escaneie o QR Code ou compartilhe o link com outros dispositivos.",
    step2: "2. Escolha uma opção à esquerda: Tela, Filme/Vídeo, Slides ou Câmera.",
    step3: "3. Para falar ao vivo, toque em Ativar Microfone no topo.",
    prevSlide: "Anterior",
    nextSlide: "Próximo",
    leaveRoom: "← Sair da sala",
    room: "Sala",
    soundOn: "Som ON",
    muted: "Mudo",
    fullscreen: "Tela cheia",
    rotate: "Girar",
    stretch: "Esticar",
    original: "Original",
    hide: "Ocultar",
    exit: "Sair",
    tapToPlay: "▶ Tocar para ativar vídeo e som",
    waitingDesc:
      "Quando o emissor escolher o que transmitir, a imagem aparecerá aqui automaticamente.",
    tipFullscreen:
      "💡 Dica: Pressione sempre o botão verde Tela cheia para usar zoom, giro e movimento.",
    guideMobileTitle: "Em Tela Cheia — Celular (Android / iPhone)",
    guideMobile1: "2 dedos (pinça + arrastar): zoom e movimento simultâneos.",
    guideMobile2: "1 dedo (arrastar): mova o vídeo livremente.",
    guideMobile3: "1 toque ou Ocultar: mostra/oculta Girar, Esticar e Áudio.",
    guidePcTitle: "Em Tela Cheia — PC / Notebook",
    guidePc1: "Roda do mouse: aproxima ou afasta o zoom (até 4x).",
    guidePc2: "Clique + arrastar: mova o enquadramento livremente.",
    guidePc3: "1 clique ou Ocultar: mostra/oculta os controles flutuantes.",
  },
  ru: {
    badge: "WebRTC в реальном времени · Без проводов",
    subtitle:
      "Транслируйте экран телефона или ПК, локальные фильмы с оригинальным звуком, слайды или камеру, чтобы все смотрели и слушали одновременно.",
    hostTitle: "Транслировать (Ведущий)",
    hostDesc:
      "Создайте комнату с QR-кодом и делитесь экраном, локальным видео, слайдами и микрофоном.",
    hostCta: "Создать комнату",
    joinTitle: "Присоединиться (Зритель)",
    joinDesc:
      "Введите код комнаты или отсканируйте QR-код ведущего для просмотра в прямом эфире.",
    joinBtn: "Войти",
    donateBtn: "Поддержать SyCast (Донат)",
    encrypted: "Зашифрованное P2P-соединение",
    donateTitle: "Поддержите разработку SyCast",
    donateDesc:
      "Ваша поддержка помогает сохранять SyCast бесплатным, без рекламы и развивать новые функции.",
    close: "Закрыть",
    backHome: "← На главную",
    studioTitle: "Студия трансляции",
    connected: "подключено",
    micOn: "Микрофон ВКЛ",
    micOff: "Включить микрофон",
    roomCode: "Код комнаты",
    copyLink: "Копировать ссылку",
    copied: "Скопировано",
    whatToStream: "Что вы хотите транслировать?",
    srcScreen: "Экран или приложение",
    srcScreenDesc: "Трансляция экрана и звука",
    srcVideo: "Локальный фильм / видео",
    srcVideoDesc: "Прямо из файла со звуком",
    srcSlides: "Слайды / Изображения",
    srcSlidesDesc: "Выберите несколько картинок",
    srcCam: "Живая камера (Live Cam)",
    srcCamDesc: "Трансляция с камеры телефона или ПК",
    switchCamFront: "Переключить на фронтальную",
    switchCamBack: "Переключить на основную",
    howToStart: "Как начать трансляцию?",
    step1: "1. Отсканируйте QR-код или отправьте ссылку другим устройствам.",
    step2: "2. Выберите источник слева: Экран, Фильм, Слайды или Камера.",
    step3: "3. Чтобы говорить в эфире, нажмите Включить микрофон справа вверху.",
    prevSlide: "Назад",
    nextSlide: "Далее",
    leaveRoom: "← Выйти из комнаты",
    room: "Комната",
    soundOn: "Звук ВКЛ",
    muted: "Без звука",
    fullscreen: "На весь экран",
    rotate: "Повернуть",
    stretch: "Растянуть",
    original: "Оригинал",
    hide: "Скрыть",
    exit: "Выход",
    tapToPlay: "▶ Нажмите для включения видео и звука",
    waitingDesc:
      "Как только ведущий выберет источник трансляции, видео появится здесь автоматически.",
    tipFullscreen:
      "💡 Совет: Всегда нажимайте зеленую кнопку На весь экран для зума, поворота и перемещения.",
    guideMobileTitle: "В полноэкранном режиме — Смартфон",
    guideMobile1: "2 пальца (щипок + сдвиг): зум и перемещение одновременно.",
    guideMobile2: "1 палец (перетаскивание): свободное перемещение видео.",
    guideMobile3: "1 касание или Скрыть: показать/скрыть Поворот, Растянуть и Звук.",
    guidePcTitle: "В полноэкранном режиме — ПК / Ноутбук",
    guidePc1: "Колесо мыши: приближение или отдаление (до 4x).",
    guidePc2: "Клик + перетаскивание: свободное перемещение кадра.",
    guidePc3: "1 клик или Скрыть: показать/скрыть панель управления.",
  },
};
