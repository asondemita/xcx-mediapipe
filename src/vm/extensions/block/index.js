import {
    FilesetResolver,
    GestureRecognizer,
    FaceLandmarker,
    PoseLandmarker,
    ObjectDetector
} from '@mediapipe/tasks-vision';
import BlockType from '../../extension-support/block-type';
import ArgumentType from '../../extension-support/argument-type';
import Cast from '../../util/cast';
import {STAGE_WIDTH, STAGE_HEIGHT, toStageX, toStageY} from './stage-coordinates';
import {OBJECT_LABELS, normalizeLabel, objectMessageId} from './object-labels';
import translations from './translations.json';
import blockIcon from './block-icon.svg';
import menuIcon from './menu-icon.svg';

/**
 * Formatter which is used for translation.
 * This will be replaced which is used in the runtime.
 * @param {object} messageData - format-message object
 * @returns {string} - message for the locale
 */
let formatMessage = messageData => messageData.default;

/**
 * Setup format-message for this extension.
 */
const setupTranslations = () => {
    if (typeof formatMessage.setup !== 'function') return;
    const localeSetup = formatMessage.setup();
    if (localeSetup && localeSetup.translations[localeSetup.locale]) {
        Object.assign(
            localeSetup.translations[localeSetup.locale],
            translations[localeSetup.locale]
        );
    }
};

const EXTENSION_ID = 'mediapipe';

/**
 * URL to get this extension as a module.
 * When it was loaded as a module, 'extensionURL' will be replaced a URL which is retrieved from.
 * @type {string}
 */
let extensionURL = 'https://asondemita.github.io/xcx-mediapipe/dist/mediapipe.mjs';

/**
 * Version of @mediapipe/tasks-vision whose WASM runtime is fetched. It must
 * be the version bundled into this module (see package.json); a unit test
 * checks that the two agree.
 * @type {string}
 */
const TASKS_VISION_VERSION = '1.3.0';

/**
 * Where the WASM runtime is downloaded from (it is too large to bundle).
 * @type {string}
 */
const WASM_BASE_URL =
    `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${TASKS_VISION_VERSION}/wasm`;

const MODEL_BASE_URL = 'https://storage.googleapis.com/mediapipe-models';

/**
 * Maximum number of hands / faces / people detected at once.
 * @type {number}
 */
const MAX_HANDS = 2;
const MAX_FACES = 2;
const MAX_POSES = 2;
const MAX_OBJECTS = 10;

/**
 * Things the object detector is less sure about than this are ignored.
 * @type {number}
 */
const OBJECT_SCORE_THRESHOLD = 0.5;

/**
 * The detectors this extension offers. Each is created on first use.
 * `landmarksKey` is the result property holding one landmark list per
 * detected hand / face / person.
 * @type {object}
 */
const DETECTORS = {
    hand: {
        landmarksKey: 'landmarks',
        create: (fileset, delegate) => GestureRecognizer.createFromOptions(fileset, {
            baseOptions: {
                modelAssetPath:
                    `${MODEL_BASE_URL}/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task`,
                delegate
            },
            runningMode: 'VIDEO',
            numHands: MAX_HANDS
        }),
        run: (task, video, timestamp) => task.recognizeForVideo(video, timestamp)
    },
    face: {
        landmarksKey: 'faceLandmarks',
        create: (fileset, delegate) => FaceLandmarker.createFromOptions(fileset, {
            baseOptions: {
                modelAssetPath:
                    `${MODEL_BASE_URL}/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
                delegate
            },
            runningMode: 'VIDEO',
            numFaces: MAX_FACES,
            outputFaceBlendshapes: true
        }),
        run: (task, video, timestamp) => task.detectForVideo(video, timestamp)
    },
    pose: {
        landmarksKey: 'landmarks',
        create: (fileset, delegate) => PoseLandmarker.createFromOptions(fileset, {
            baseOptions: {
                modelAssetPath:
                    `${MODEL_BASE_URL}/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task`,
                delegate
            },
            runningMode: 'VIDEO',
            numPoses: MAX_POSES
        }),
        run: (task, video, timestamp) => task.detectForVideo(video, timestamp)
    },
    object: {
        create: (fileset, delegate) => ObjectDetector.createFromOptions(fileset, {
            baseOptions: {
                modelAssetPath:
                    `${MODEL_BASE_URL}/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite`,
                delegate
            },
            runningMode: 'VIDEO',
            maxResults: MAX_OBJECTS,
            scoreThreshold: OBJECT_SCORE_THRESHOLD
        }),
        run: (task, video, timestamp) => task.detectForVideo(video, timestamp)
    }
};
const KINDS = Object.keys(DETECTORS);

/**
 * Video states, the same values as the video sensing extension.
 */
const VideoState = {
    OFF: 'off',
    ON: 'on',
    ON_FLIPPED: 'on-flipped'
};

/**
 * Gesture categories of the MediaPipe gesture recognizer ('None' is left out).
 * @type {Array}
 */
const GESTURES = [
    {value: 'Closed_Fist', id: 'mediapipe.gesture.closedFist', default: 'グー'},
    {value: 'Victory', id: 'mediapipe.gesture.victory', default: 'チョキ'},
    {value: 'Open_Palm', id: 'mediapipe.gesture.openPalm', default: 'パー'},
    {value: 'Pointing_Up', id: 'mediapipe.gesture.pointingUp', default: '指さし'},
    {value: 'Thumb_Up', id: 'mediapipe.gesture.thumbUp', default: 'いいね'},
    {value: 'Thumb_Down', id: 'mediapipe.gesture.thumbDown', default: 'よくないね'},
    {value: 'ILoveYou', id: 'mediapipe.gesture.iLoveYou', default: 'アイラブユー'}
];

/**
 * Menu items for landmark indices. "Left" / "right" are always the person's
 * own left / right, as in MediaPipe.
 */
const HAND_PARTS = [
    {value: 8, id: 'mediapipe.handPart.indexTip', default: '人差し指の先'},
    {value: 4, id: 'mediapipe.handPart.thumbTip', default: '親指の先'},
    {value: 12, id: 'mediapipe.handPart.middleTip', default: '中指の先'},
    {value: 16, id: 'mediapipe.handPart.ringTip', default: '薬指の先'},
    {value: 20, id: 'mediapipe.handPart.pinkyTip', default: '小指の先'},
    {value: 9, id: 'mediapipe.handPart.palm', default: '手のひら'},
    {value: 0, id: 'mediapipe.handPart.wrist', default: '手首'}
];

const FACE_PARTS = [
    {value: 1, id: 'mediapipe.facePart.nose', default: '鼻'},
    {value: 468, id: 'mediapipe.facePart.rightEye', default: '右目'},
    {value: 473, id: 'mediapipe.facePart.leftEye', default: '左目'},
    {value: 13, id: 'mediapipe.facePart.upperLip', default: '上くちびる'},
    {value: 14, id: 'mediapipe.facePart.lowerLip', default: '下くちびる'},
    {value: 61, id: 'mediapipe.facePart.mouthRight', default: '口の右はし'},
    {value: 291, id: 'mediapipe.facePart.mouthLeft', default: '口の左はし'},
    {value: 10, id: 'mediapipe.facePart.forehead', default: 'おでこ'},
    {value: 152, id: 'mediapipe.facePart.chin', default: 'あご'}
];

const POSE_PARTS = [
    {value: 0, id: 'mediapipe.posePart.nose', default: '鼻'},
    {value: 5, id: 'mediapipe.posePart.rightEye', default: '右目'},
    {value: 2, id: 'mediapipe.posePart.leftEye', default: '左目'},
    {value: 8, id: 'mediapipe.posePart.rightEar', default: '右耳'},
    {value: 7, id: 'mediapipe.posePart.leftEar', default: '左耳'},
    {value: 12, id: 'mediapipe.posePart.rightShoulder', default: '右肩'},
    {value: 11, id: 'mediapipe.posePart.leftShoulder', default: '左肩'},
    {value: 14, id: 'mediapipe.posePart.rightElbow', default: '右ひじ'},
    {value: 13, id: 'mediapipe.posePart.leftElbow', default: '左ひじ'},
    {value: 16, id: 'mediapipe.posePart.rightWrist', default: '右手首'},
    {value: 15, id: 'mediapipe.posePart.leftWrist', default: '左手首'},
    {value: 24, id: 'mediapipe.posePart.rightHip', default: '右腰'},
    {value: 23, id: 'mediapipe.posePart.leftHip', default: '左腰'},
    {value: 26, id: 'mediapipe.posePart.rightKnee', default: '右ひざ'},
    {value: 25, id: 'mediapipe.posePart.leftKnee', default: '左ひざ'},
    {value: 28, id: 'mediapipe.posePart.rightAnkle', default: '右足首'},
    {value: 27, id: 'mediapipe.posePart.leftAnkle', default: '左足首'}
];

/**
 * Face expressions. Each is the average of the listed MediaPipe blendshapes.
 * @type {Array}
 */
const EXPRESSIONS = [
    {value: 'smile',
        id: 'mediapipe.expression.smile',
        default: '笑顔',
        shapes: ['mouthSmileLeft', 'mouthSmileRight']},
    {value: 'jawOpen',
        id: 'mediapipe.expression.jawOpen',
        default: '口を開ける',
        shapes: ['jawOpen']},
    {value: 'mouthPucker',
        id: 'mediapipe.expression.mouthPucker',
        default: '口をすぼめる',
        shapes: ['mouthPucker']},
    {value: 'eyeBlinkRight',
        id: 'mediapipe.expression.eyeBlinkRight',
        default: '右目を閉じる',
        shapes: ['eyeBlinkRight']},
    {value: 'eyeBlinkLeft',
        id: 'mediapipe.expression.eyeBlinkLeft',
        default: '左目を閉じる',
        shapes: ['eyeBlinkLeft']},
    {value: 'browUp',
        id: 'mediapipe.expression.browUp',
        default: 'まゆを上げる',
        shapes: ['browInnerUp']}
];

/**
 * Landmark used to order detections from the left of the stage to the right,
 * so that "1" and "2" do not swap when MediaPipe reorders its output.
 */
const ORDER_LANDMARK = {hand: 0, face: 1, pose: 0};

/**
 * Colors of the landmark overlay.
 */
const OVERLAY_COLORS = {hand: '#00c853', face: '#00b0ff', pose: '#ff6d00', object: '#d500f9'};

/**
 * The overlay canvas is drawn at twice the stage size to stay sharp.
 * @type {number}
 */
const OVERLAY_SCALE = 2;

const round1 = value => Math.round(value * 10) / 10;

/**
 * Scratch 3.0 blocks which detect hands, faces and body poses in the camera
 * video with MediaPipe.
 */
class ExtensionBlocks {
    /**
     * A translation object which is used in this class.
     * @param {FormatObject} formatter - translation object
     */
    static set formatMessage (formatter) {
        formatMessage = formatter;
        if (formatMessage) setupTranslations();
    }

    /**
     * @return {string} - the name of this extension.
     */
    static get EXTENSION_NAME () {
        return formatMessage({
            id: 'mediapipe.name',
            default: 'MediaPipe',
            description: 'name of the extension'
        });
    }

    /**
     * @return {string} - the ID of this extension.
     */
    static get EXTENSION_ID () {
        return EXTENSION_ID;
    }

    /**
     * @return {string} - version of the MediaPipe WASM runtime this extension loads.
     */
    static get TASKS_VISION_VERSION () {
        return TASKS_VISION_VERSION;
    }

    /**
     * URL to get this extension.
     * @type {string}
     */
    static get extensionURL () {
        return extensionURL;
    }

    /**
     * Set URL to get this extension.
     * The extensionURL will be changed to the URL of the loading server.
     * @param {string} url - URL
     */
    static set extensionURL (url) {
        extensionURL = url;
    }

    /**
     * Construct a set of blocks for the MediaPipe extension.
     * @param {Runtime} runtime - the Scratch 3.0 runtime.
     */
    constructor (runtime) {
        /**
         * The Scratch 3.0 runtime.
         * @type {Runtime}
         */
        this.runtime = runtime;

        if (runtime.formatMessage) {
            // Replace 'formatMessage' to a formatter which is used in the runtime.
            formatMessage = runtime.formatMessage;
        }

        // Which detectors are running.
        this._enabled = {hand: false, face: false, pose: false, object: false};

        // Latest detections per kind, ordered left to right on the stage.
        // Each item: {landmarks: [{x, y}] (normalized), ...kind-specific}.
        // Objects have no landmarks: {label, score, x, y, width, height}
        // (normalized box center and size), ordered most certain first.
        this._detections = {hand: [], face: [], pose: [], object: []};

        // Loaded MediaPipe tasks and their in-flight load promises.
        this._tasks = {hand: null, face: null, pose: null, object: null};
        this._taskPromises = {hand: null, face: null, pose: null, object: null};
        this._filesetPromise = null;

        // Detection loop state.
        this._loopScheduled = false;
        this._lastVideoTime = -1;
        this._lastTimestamp = 0;

        // Landmark overlay (created lazily on first use).
        this._landmarksVisible = false;
        this._overlayCanvas = null;
        this._overlayCtx = null;
        this._overlaySkinId = null;
        this._overlayDrawableId = null;
    }

    /**
     * @returns {object} metadata for this extension and its blocks.
     */
    getInfo () {
        setupTranslations();
        return {
            id: ExtensionBlocks.EXTENSION_ID,
            name: ExtensionBlocks.EXTENSION_NAME,
            extensionURL: ExtensionBlocks.extensionURL,
            blockIconURI: blockIcon,
            menuIconURI: menuIcon,
            showStatusButton: false,
            blocks: [
                {
                    opcode: 'videoToggle',
                    blockType: BlockType.COMMAND,
                    text: formatMessage({
                        id: 'mediapipe.videoToggle',
                        default: 'ビデオを [VIDEO_STATE] にする',
                        description: 'turn the camera video on or off'
                    }),
                    arguments: {
                        VIDEO_STATE: {
                            type: ArgumentType.STRING,
                            menu: 'videoStateMenu',
                            defaultValue: VideoState.ON
                        }
                    }
                },
                {
                    opcode: 'setVideoTransparency',
                    blockType: BlockType.COMMAND,
                    text: formatMessage({
                        id: 'mediapipe.setVideoTransparency',
                        default: 'ビデオの透明度を [TRANSPARENCY] にする',
                        description: 'set the transparency of the video preview'
                    }),
                    arguments: {
                        TRANSPARENCY: {type: ArgumentType.NUMBER, defaultValue: 50}
                    }
                },
                '---',
                {
                    opcode: 'startDetection',
                    blockType: BlockType.COMMAND,
                    text: formatMessage({
                        id: 'mediapipe.startDetection',
                        default: '[KIND] の検出を始める',
                        description: 'start detecting hands, faces or bodies'
                    }),
                    arguments: {
                        KIND: {type: ArgumentType.STRING, menu: 'kindMenu', defaultValue: 'hand'}
                    }
                },
                {
                    opcode: 'stopDetection',
                    blockType: BlockType.COMMAND,
                    text: formatMessage({
                        id: 'mediapipe.stopDetection',
                        default: '[KIND] の検出を止める',
                        description: 'stop detecting hands, faces or bodies'
                    }),
                    arguments: {
                        KIND: {type: ArgumentType.STRING, menu: 'kindMenu', defaultValue: 'hand'}
                    }
                },
                {
                    opcode: 'setLandmarksVisible',
                    blockType: BlockType.COMMAND,
                    text: formatMessage({
                        id: 'mediapipe.setLandmarksVisible',
                        default: '検出した点を [MODE]',
                        description: 'show or hide the detected landmarks on the stage'
                    }),
                    arguments: {
                        MODE: {type: ArgumentType.STRING, menu: 'showHideMenu', defaultValue: 'show'}
                    }
                },
                '---',
                {
                    opcode: 'whenObjectFound',
                    blockType: BlockType.HAT,
                    text: formatMessage({
                        id: 'mediapipe.whenObjectFound',
                        default: '物の [OBJECT] がみつかったとき',
                        description: 'runs when the chosen kind of thing comes into view'
                    }),
                    arguments: {
                        OBJECT: {type: ArgumentType.STRING, menu: 'objectMenu', defaultValue: 'dog'}
                    }
                },
                {
                    opcode: 'isObjectFound',
                    blockType: BlockType.BOOLEAN,
                    text: formatMessage({
                        id: 'mediapipe.isObjectFound',
                        default: '物の [OBJECT] がみつかった',
                        description: 'whether the chosen kind of thing is in view'
                    }),
                    arguments: {
                        OBJECT: {type: ArgumentType.STRING, menu: 'objectMenu', defaultValue: 'dog'}
                    }
                },
                {
                    opcode: 'objectCount',
                    blockType: BlockType.REPORTER,
                    text: formatMessage({
                        id: 'mediapipe.objectCount',
                        default: '物の [OBJECT] の数',
                        description: 'how many of the chosen kind of thing are in view'
                    }),
                    arguments: {
                        OBJECT: {type: ArgumentType.STRING, menu: 'objectMenu', defaultValue: 'dog'}
                    }
                },
                {
                    opcode: 'objectValue',
                    blockType: BlockType.REPORTER,
                    text: formatMessage({
                        id: 'mediapipe.objectValue',
                        default: '物の [OBJECT] の [NUMBER] 番目の [VALUE]',
                        description: 'stage position or size of the n-th of the chosen kind of thing'
                    }),
                    arguments: {
                        OBJECT: {type: ArgumentType.STRING, menu: 'objectMenu', defaultValue: 'dog'},
                        NUMBER: {type: ArgumentType.NUMBER, defaultValue: 1},
                        VALUE: {type: ArgumentType.STRING, menu: 'objectValueMenu', defaultValue: 'x'}
                    }
                },
                '---',
                {
                    opcode: 'handCount',
                    blockType: BlockType.REPORTER,
                    text: formatMessage({
                        id: 'mediapipe.handCount',
                        default: '手の数',
                        description: 'number of detected hands'
                    })
                },
                {
                    opcode: 'handPosition',
                    blockType: BlockType.REPORTER,
                    text: formatMessage({
                        id: 'mediapipe.handPosition',
                        default: '[HAND] の [PART] の [AXIS]',
                        description: 'stage position of a hand landmark'
                    }),
                    arguments: {
                        HAND: {type: ArgumentType.STRING, menu: 'handMenu', defaultValue: '1'},
                        PART: {type: ArgumentType.STRING, menu: 'handPartMenu', defaultValue: '8'},
                        AXIS: {type: ArgumentType.STRING, menu: 'axisMenu', defaultValue: 'x'}
                    }
                },
                {
                    opcode: 'handGesture',
                    blockType: BlockType.REPORTER,
                    text: formatMessage({
                        id: 'mediapipe.handGesture',
                        default: '[HAND] のジェスチャー',
                        description: 'name of the gesture a hand is making'
                    }),
                    arguments: {
                        HAND: {type: ArgumentType.STRING, menu: 'handMenu', defaultValue: '1'}
                    }
                },
                {
                    opcode: 'isHandGesture',
                    blockType: BlockType.BOOLEAN,
                    text: formatMessage({
                        id: 'mediapipe.isHandGesture',
                        default: '[HAND] が [GESTURE]',
                        description: 'whether a hand is making the gesture'
                    }),
                    arguments: {
                        HAND: {type: ArgumentType.STRING, menu: 'handMenu', defaultValue: '1'},
                        GESTURE: {
                            type: ArgumentType.STRING,
                            menu: 'gestureMenu',
                            defaultValue: 'Open_Palm'
                        }
                    }
                },
                {
                    opcode: 'whenGesture',
                    blockType: BlockType.HAT,
                    text: formatMessage({
                        id: 'mediapipe.whenGesture',
                        default: '手が [GESTURE] になったとき',
                        description: 'runs when any hand starts making the gesture'
                    }),
                    arguments: {
                        GESTURE: {
                            type: ArgumentType.STRING,
                            menu: 'gestureMenu',
                            defaultValue: 'Open_Palm'
                        }
                    }
                },
                '---',
                {
                    opcode: 'faceCount',
                    blockType: BlockType.REPORTER,
                    text: formatMessage({
                        id: 'mediapipe.faceCount',
                        default: '顔の数',
                        description: 'number of detected faces'
                    })
                },
                {
                    opcode: 'facePosition',
                    blockType: BlockType.REPORTER,
                    text: formatMessage({
                        id: 'mediapipe.facePosition',
                        default: '顔 [FACE] の [PART] の [AXIS]',
                        description: 'stage position of a face landmark'
                    }),
                    arguments: {
                        FACE: {type: ArgumentType.NUMBER, defaultValue: 1},
                        PART: {type: ArgumentType.STRING, menu: 'facePartMenu', defaultValue: '1'},
                        AXIS: {type: ArgumentType.STRING, menu: 'axisMenu', defaultValue: 'x'}
                    }
                },
                {
                    opcode: 'faceExpression',
                    blockType: BlockType.REPORTER,
                    text: formatMessage({
                        id: 'mediapipe.faceExpression',
                        default: '顔 [FACE] の [EXPRESSION] の強さ',
                        description: 'strength (0-100) of a face expression'
                    }),
                    arguments: {
                        FACE: {type: ArgumentType.NUMBER, defaultValue: 1},
                        EXPRESSION: {
                            type: ArgumentType.STRING,
                            menu: 'expressionMenu',
                            defaultValue: 'smile'
                        }
                    }
                },
                '---',
                {
                    opcode: 'poseCount',
                    blockType: BlockType.REPORTER,
                    text: formatMessage({
                        id: 'mediapipe.poseCount',
                        default: '人の数',
                        description: 'number of detected people'
                    })
                },
                {
                    opcode: 'posePosition',
                    blockType: BlockType.REPORTER,
                    text: formatMessage({
                        id: 'mediapipe.posePosition',
                        default: '人 [PERSON] の [PART] の [AXIS]',
                        description: 'stage position of a body landmark'
                    }),
                    arguments: {
                        PERSON: {type: ArgumentType.NUMBER, defaultValue: 1},
                        PART: {type: ArgumentType.STRING, menu: 'posePartMenu', defaultValue: '0'},
                        AXIS: {type: ArgumentType.STRING, menu: 'axisMenu', defaultValue: 'x'}
                    }
                }
            ],
            menus: {
                videoStateMenu: {acceptReporters: false, items: 'getVideoStateMenu'},
                kindMenu: {acceptReporters: false, items: 'getKindMenu'},
                showHideMenu: {acceptReporters: false, items: 'getShowHideMenu'},
                axisMenu: {acceptReporters: false, items: 'getAxisMenu'},
                handMenu: {acceptReporters: true, items: 'getHandMenu'},
                gestureMenu: {acceptReporters: false, items: 'getGestureMenu'},
                // Part menus accept reporters so any landmark number can be used.
                handPartMenu: {acceptReporters: true, items: 'getHandPartMenu'},
                facePartMenu: {acceptReporters: true, items: 'getFacePartMenu'},
                posePartMenu: {acceptReporters: true, items: 'getPosePartMenu'},
                expressionMenu: {acceptReporters: false, items: 'getExpressionMenu'},
                objectMenu: {acceptReporters: false, items: 'getObjectMenu'},
                objectValueMenu: {acceptReporters: false, items: 'getObjectValueMenu'}
            }
        };
    }

    // ---- Menus ----

    /**
     * Build menu items from a list of {value, id, default}.
     * @param {Array} list - menu definitions.
     * @returns {Array} - items for a block menu.
     */
    _menuItems (list) {
        return list.map(item => ({
            text: formatMessage({id: item.id, default: item.default, description: 'menu item'}),
            value: String(item.value)
        }));
    }

    getVideoStateMenu () {
        return this._menuItems([
            {value: VideoState.ON, id: 'mediapipe.videoState.on', default: '入'},
            {value: VideoState.OFF, id: 'mediapipe.videoState.off', default: '切'},
            {value: VideoState.ON_FLIPPED, id: 'mediapipe.videoState.onFlipped', default: '左右反転'}
        ]);
    }

    getKindMenu () {
        return this._menuItems([
            {value: 'hand', id: 'mediapipe.kind.hand', default: '手'},
            {value: 'face', id: 'mediapipe.kind.face', default: '顔'},
            {value: 'pose', id: 'mediapipe.kind.pose', default: '体'},
            {value: 'object', id: 'mediapipe.kind.object', default: '物'}
        ]);
    }

    getShowHideMenu () {
        return this._menuItems([
            {value: 'show', id: 'mediapipe.landmarks.show', default: '表示する'},
            {value: 'hide', id: 'mediapipe.landmarks.hide', default: '隠す'}
        ]);
    }

    getAxisMenu () {
        return this._menuItems([
            {value: 'x', id: 'mediapipe.axis.x', default: 'x座標'},
            {value: 'y', id: 'mediapipe.axis.y', default: 'y座標'}
        ]);
    }

    getHandMenu () {
        return this._menuItems([
            {value: '1', id: 'mediapipe.hand.first', default: '1番目の手'},
            {value: '2', id: 'mediapipe.hand.second', default: '2番目の手'},
            {value: 'right', id: 'mediapipe.hand.right', default: '右手'},
            {value: 'left', id: 'mediapipe.hand.left', default: '左手'}
        ]);
    }

    getGestureMenu () {
        return this._menuItems(GESTURES);
    }

    getHandPartMenu () {
        return this._menuItems(HAND_PARTS);
    }

    getFacePartMenu () {
        return this._menuItems(FACE_PARTS);
    }

    getPosePartMenu () {
        return this._menuItems(POSE_PARTS);
    }

    getExpressionMenu () {
        return this._menuItems(EXPRESSIONS);
    }

    getObjectMenu () {
        return this._menuItems(OBJECT_LABELS.map(label => ({
            value: label.value,
            id: objectMessageId(label.value),
            default: label.ja
        })));
    }

    getObjectValueMenu () {
        return this._menuItems([
            {value: 'x', id: 'mediapipe.axis.x', default: 'x座標'},
            {value: 'y', id: 'mediapipe.axis.y', default: 'y座標'},
            {value: 'width', id: 'mediapipe.objectValue.width', default: '幅'},
            {value: 'height', id: 'mediapipe.objectValue.height', default: '高さ'}
        ]);
    }

    // ---- Video ----

    /**
     * @returns {?object} - the runtime's video IO device.
     */
    _videoDevice () {
        const devices = this.runtime && this.runtime.ioDevices;
        return (devices && devices.video) || null;
    }

    /**
     * @returns {?HTMLVideoElement} - the camera video element, when it is on.
     */
    _videoElement () {
        const device = this._videoDevice();
        return (device && device.provider && device.provider.video) || null;
    }

    /**
     * @returns {boolean} - whether the stage shows the video mirrored.
     */
    _isMirrored () {
        const device = this._videoDevice();
        return !device || device.mirror !== false;
    }

    /**
     * Turn the camera on (mirrored unless `flipped`).
     * @param {boolean} [flipped] - show the image as the camera sees it.
     * @returns {Promise} - resolves when the video is ready or was refused.
     */
    _enableVideo (flipped = false) {
        const device = this._videoDevice();
        if (!device) return Promise.resolve();
        device.mirror = !flipped;
        const request = device.enableVideo();
        if (!request || typeof request.then !== 'function') return Promise.resolve();
        // A refused camera permission must not break the script.
        return request.catch(() => {});
    }

    videoToggle (args) {
        const state = Cast.toString(args.VIDEO_STATE);
        const device = this._videoDevice();
        if (!device) return;
        if (state === VideoState.OFF) {
            device.disableVideo();
            this._clearDetections();
            return;
        }
        return this._enableVideo(state === VideoState.ON_FLIPPED);
    }

    setVideoTransparency (args) {
        const device = this._videoDevice();
        if (!device) return;
        const transparency = Math.max(0, Math.min(100, Cast.toNumber(args.TRANSPARENCY)));
        device.setPreviewGhost(transparency);
    }

    // ---- Detection ----

    /**
     * @returns {Promise} - resolves to the WASM fileset shared by all tasks.
     */
    _loadFileset () {
        if (!this._filesetPromise) {
            this._filesetPromise = FilesetResolver.forVisionTasks(WASM_BASE_URL)
                .catch(error => {
                    this._filesetPromise = null;
                    throw error;
                });
        }
        return this._filesetPromise;
    }

    /**
     * Create the MediaPipe task for a detector, on the GPU when possible.
     * @param {string} kind - key of DETECTORS.
     * @returns {Promise} - resolves to the task, or null when loading failed.
     */
    _loadTask (kind) {
        if (this._tasks[kind]) return Promise.resolve(this._tasks[kind]);
        if (!this._taskPromises[kind]) {
            const detector = DETECTORS[kind];
            this._taskPromises[kind] = this._loadFileset()
                .then(fileset => detector.create(fileset, 'GPU')
                    .catch(() => detector.create(fileset, 'CPU')))
                .then(task => {
                    this._tasks[kind] = task;
                    return task;
                })
                .catch(error => {
                    // Forget the failure so the block can be tried again.
                    this._taskPromises[kind] = null;
                    // eslint-disable-next-line no-console
                    console.error(`MediaPipe: failed to load the ${kind} detector`, error);
                    return null;
                });
        }
        return this._taskPromises[kind];
    }

    /**
     * Start a detector. The block waits until its model is loaded, so the
     * blocks after it can use the results right away.
     * @param {object} args - block arguments.
     * @returns {Promise|undefined} - resolves when the detector is ready.
     */
    startDetection (args) {
        const kind = Cast.toString(args.KIND);
        if (!DETECTORS[kind]) return;
        this._enabled[kind] = true;
        // Detection needs the camera, so turn it on when it is off.
        const video = this._videoElement() ? Promise.resolve() : this._enableVideo(!this._isMirrored());
        return Promise.all([video, this._loadTask(kind)]).then(() => {
            this._scheduleLoop();
        });
    }

    stopDetection (args) {
        const kind = Cast.toString(args.KIND);
        if (!DETECTORS[kind]) return;
        this._enabled[kind] = false;
        this._detections[kind] = [];
        this._drawOverlay();
    }

    _clearDetections () {
        KINDS.forEach(kind => {
            this._detections[kind] = [];
        });
        this._drawOverlay();
    }

    /**
     * Run the detection loop on the next animation frame while any detector
     * is enabled.
     */
    _scheduleLoop () {
        if (this._loopScheduled) return;
        if (!KINDS.some(kind => this._enabled[kind])) return;
        if (typeof requestAnimationFrame !== 'function') return;
        this._loopScheduled = true;
        requestAnimationFrame(() => {
            this._loopScheduled = false;
            this._detectFrame();
            this._scheduleLoop();
        });
    }

    /**
     * Run every enabled detector on the current video frame.
     */
    _detectFrame () {
        const video = this._videoElement();
        if (!video || video.readyState < 2 || !video.videoWidth) {
            // The camera was turned off: do not keep reporting stale results.
            if (!video && KINDS.some(kind => this._detections[kind].length > 0)) {
                this._clearDetections();
            }
            return;
        }
        // Skip when the camera has not produced a new frame yet.
        if (video.currentTime === this._lastVideoTime) return;
        this._lastVideoTime = video.currentTime;
        // MediaPipe requires strictly increasing timestamps.
        const timestamp = Math.max(performance.now(), this._lastTimestamp + 1);
        this._lastTimestamp = timestamp;
        KINDS.forEach(kind => {
            const task = this._tasks[kind];
            if (!this._enabled[kind] || !task) return;
            try {
                this._setResult(kind, DETECTORS[kind].run(task, video, timestamp), video);
            } catch (error) {
                // eslint-disable-next-line no-console
                console.warn(`MediaPipe: ${kind} detection failed`, error);
            }
        });
        this._drawOverlay();
    }

    /**
     * Store a MediaPipe result as a list of detections ordered from the left
     * of the stage to the right.
     * @param {string} kind - key of DETECTORS.
     * @param {object} result - result object of the MediaPipe task.
     * @param {object} [frame] - the analyzed frame ({videoWidth, videoHeight}),
     *   needed for objects, whose boxes are reported in pixels.
     */
    _setResult (kind, result, frame) {
        if (kind === 'object') {
            this._detections.object = this._objectDetections(result, frame);
            return;
        }
        const lists = (result && result[DETECTORS[kind].landmarksKey]) || [];
        const detections = lists.map((landmarks, i) => {
            const detection = {landmarks};
            if (kind === 'hand') {
                const handedness = result.handedness && result.handedness[i] && result.handedness[i][0];
                const gesture = result.gestures && result.gestures[i] && result.gestures[i][0];
                // MediaPipe reports the person's own left / right hand.
                detection.side = handedness ? handedness.categoryName.toLowerCase() : '';
                detection.gesture = gesture ? gesture.categoryName : 'None';
            } else if (kind === 'face') {
                const shapes = result.faceBlendshapes && result.faceBlendshapes[i];
                detection.blendshapes = {};
                ((shapes && shapes.categories) || []).forEach(category => {
                    detection.blendshapes[category.categoryName] = category.score;
                });
            }
            return detection;
        });
        const mirror = this._isMirrored();
        const orderIndex = ORDER_LANDMARK[kind];
        const orderX = detection => {
            const landmark = detection.landmarks[orderIndex];
            return landmark ? toStageX(landmark.x, mirror) : 0;
        };
        detections.sort((a, b) => orderX(a) - orderX(b));
        this._detections[kind] = detections;
    }

    /**
     * Convert an object detector result to normalized boxes, most certain first.
     * @param {object} result - result object of the object detector.
     * @param {object} frame - the analyzed frame ({videoWidth, videoHeight}).
     * @returns {Array} - list of {label, score, x, y, width, height}.
     */
    _objectDetections (result, frame) {
        const frameWidth = frame && frame.videoWidth;
        const frameHeight = frame && frame.videoHeight;
        if (!frameWidth || !frameHeight) return [];
        const objects = [];
        ((result && result.detections) || []).forEach(detection => {
            const category = detection.categories && detection.categories[0];
            const box = detection.boundingBox;
            if (!category || !box) return;
            // Keep the part of the box that is inside the frame.
            const left = Math.max(0, box.originX);
            const top = Math.max(0, box.originY);
            const right = Math.min(frameWidth, box.originX + box.width);
            const bottom = Math.min(frameHeight, box.originY + box.height);
            if (right <= left || bottom <= top) return;
            objects.push({
                label: normalizeLabel(category.categoryName),
                score: category.score,
                x: (left + right) / 2 / frameWidth,
                y: (top + bottom) / 2 / frameHeight,
                width: (right - left) / frameWidth,
                height: (bottom - top) / frameHeight
            });
        });
        objects.sort((a, b) => b.score - a.score);
        return objects;
    }

    /**
     * The detected things of a kind, numbered from the left of the stage to
     * the right (like hands, faces and people) so that the numbers do not
     * swap from frame to frame.
     * @param {*} label - value of the object menu.
     * @returns {Array} - the object detections of that kind.
     */
    _objectsFor (label) {
        const key = normalizeLabel(Cast.toString(label));
        const mirror = this._isMirrored();
        return this._detections.object
            .filter(object => object.label === key)
            .sort((a, b) => toStageX(a.x, mirror) - toStageX(b.x, mirror));
    }

    /**
     * @param {string} kind - key of DETECTORS.
     * @param {*} number - 1-based number from a block argument.
     * @returns {?object} - the detection, or null when there is none.
     */
    _detectionAt (kind, number) {
        const index = Math.floor(Cast.toNumber(number)) - 1;
        return this._detections[kind][index] || null;
    }

    /**
     * @param {*} hand - value of the hand menu: a number, 'right' or 'left'.
     * @returns {?object} - the hand detection, or null when there is none.
     */
    _handFor (hand) {
        const key = Cast.toString(hand).trim()
            .toLowerCase();
        if (key === 'right' || key === 'left') {
            return this._detections.hand.find(detection => detection.side === key) || null;
        }
        return this._detectionAt('hand', hand);
    }

    /**
     * Stage coordinate of a landmark.
     * @param {?object} detection - a detection or null.
     * @param {*} part - landmark index from a block argument.
     * @param {*} axis - 'x' or 'y'.
     * @returns {number|string} - the coordinate, or '' when it is not detected.
     */
    _coordinate (detection, part, axis) {
        if (!detection) return '';
        const landmark = detection.landmarks[Math.floor(Cast.toNumber(part))];
        if (!landmark) return '';
        if (Cast.toString(axis) === 'y') return round1(toStageY(landmark.y));
        return round1(toStageX(landmark.x, this._isMirrored()));
    }

    // ---- Blocks: hands ----

    handCount () {
        return this._detections.hand.length;
    }

    handPosition (args) {
        return this._coordinate(this._handFor(args.HAND), args.PART, args.AXIS);
    }

    handGesture (args) {
        const hand = this._handFor(args.HAND);
        const gesture = hand && GESTURES.find(item => item.value === hand.gesture);
        if (!gesture) return '';
        return formatMessage({id: gesture.id, default: gesture.default, description: 'gesture name'});
    }

    isHandGesture (args) {
        const hand = this._handFor(args.HAND);
        return Boolean(hand) && hand.gesture === Cast.toString(args.GESTURE);
    }

    whenGesture (args) {
        const gesture = Cast.toString(args.GESTURE);
        return this._detections.hand.some(hand => hand.gesture === gesture);
    }

    // ---- Blocks: faces ----

    faceCount () {
        return this._detections.face.length;
    }

    facePosition (args) {
        return this._coordinate(this._detectionAt('face', args.FACE), args.PART, args.AXIS);
    }

    faceExpression (args) {
        const face = this._detectionAt('face', args.FACE);
        if (!face) return 0;
        const expression = EXPRESSIONS.find(item => item.value === Cast.toString(args.EXPRESSION));
        if (!expression) return 0;
        const total = expression.shapes.reduce(
            (sum, shape) => sum + (face.blendshapes[shape] || 0), 0);
        return Math.round((total / expression.shapes.length) * 100);
    }

    // ---- Blocks: body ----

    poseCount () {
        return this._detections.pose.length;
    }

    posePosition (args) {
        return this._coordinate(this._detectionAt('pose', args.PERSON), args.PART, args.AXIS);
    }

    // ---- Blocks: things ----

    whenObjectFound (args) {
        return this.isObjectFound(args);
    }

    isObjectFound (args) {
        return this._objectsFor(args.OBJECT).length > 0;
    }

    objectCount (args) {
        return this._objectsFor(args.OBJECT).length;
    }

    objectValue (args) {
        const index = Math.floor(Cast.toNumber(args.NUMBER)) - 1;
        const object = this._objectsFor(args.OBJECT)[index];
        if (!object) return '';
        switch (Cast.toString(args.VALUE)) {
        case 'y': return round1(toStageY(object.y));
        case 'width': return round1(object.width * STAGE_WIDTH);
        case 'height': return round1(object.height * STAGE_HEIGHT);
        default: return round1(toStageX(object.x, this._isMirrored()));
        }
    }

    // ---- Landmark overlay ----

    setLandmarksVisible (args) {
        this._landmarksVisible = Cast.toString(args.MODE) === 'show';
        this._drawOverlay();
    }

    /**
     * Create the renderer skin and drawable for the overlay if needed.
     * @returns {boolean} - whether the overlay is available.
     */
    _ensureOverlay () {
        if (this._overlaySkinId !== null) return true;
        const renderer = this.runtime && this.runtime.renderer;
        if (!renderer || typeof document === 'undefined') return false;
        const canvas = document.createElement('canvas');
        canvas.width = STAGE_WIDTH * OVERLAY_SCALE;
        canvas.height = STAGE_HEIGHT * OVERLAY_SCALE;
        this._overlayCanvas = canvas;
        this._overlayCtx = canvas.getContext('2d');
        this._overlaySkinId = renderer.createBitmapSkin(canvas, OVERLAY_SCALE);
        // The 'pen' layer group is above the video and behind every sprite.
        this._overlayDrawableId = renderer.createDrawable('pen');
        renderer.updateDrawableSkinId(this._overlayDrawableId, this._overlaySkinId);
        return true;
    }

    /**
     * Redraw the overlay from the latest detections (or clear it when hidden).
     */
    _drawOverlay () {
        // Nothing to clear when the overlay was never shown.
        if (!this._landmarksVisible && this._overlaySkinId === null) return;
        if (!this._ensureOverlay()) return;
        const ctx = this._overlayCtx;
        const mirror = this._isMirrored();
        ctx.clearRect(0, 0, this._overlayCanvas.width, this._overlayCanvas.height);
        if (this._landmarksVisible) {
            const point = landmark => ({
                x: (toStageX(landmark.x, mirror) + (STAGE_WIDTH / 2)) * OVERLAY_SCALE,
                y: ((STAGE_HEIGHT / 2) - toStageY(landmark.y)) * OVERLAY_SCALE
            });
            this._detections.object.forEach(object => {
                this._drawBox(ctx, object, mirror);
            });
            this._detections.face.forEach(face => {
                this._drawLines(ctx, face.landmarks, FaceLandmarker.FACE_LANDMARKS_CONTOURS,
                    OVERLAY_COLORS.face, 1.5, point);
            });
            this._detections.pose.forEach(pose => {
                this._drawLines(ctx, pose.landmarks, PoseLandmarker.POSE_CONNECTIONS,
                    OVERLAY_COLORS.pose, 4, point);
                this._drawDots(ctx, pose.landmarks, OVERLAY_COLORS.pose, 5, point);
            });
            this._detections.hand.forEach(hand => {
                this._drawLines(ctx, hand.landmarks, GestureRecognizer.HAND_CONNECTIONS,
                    OVERLAY_COLORS.hand, 4, point);
                this._drawDots(ctx, hand.landmarks, OVERLAY_COLORS.hand, 5, point);
            });
        }
        this.runtime.renderer.updateBitmapSkin(this._overlaySkinId, this._overlayCanvas, OVERLAY_SCALE);
        this.runtime.requestRedraw();
    }

    _drawLines (ctx, landmarks, connections, color, width, point) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        (connections || []).forEach(connection => {
            const start = landmarks[connection.start];
            const end = landmarks[connection.end];
            if (!start || !end) return;
            const from = point(start);
            const to = point(end);
            ctx.moveTo(from.x, from.y);
            ctx.lineTo(to.x, to.y);
        });
        ctx.stroke();
    }

    /**
     * Draw the box of a detected thing with its name.
     * @param {CanvasRenderingContext2D} ctx - drawing context.
     * @param {object} object - an object detection.
     * @param {boolean} mirror - whether the video preview is mirrored.
     */
    _drawBox (ctx, object, mirror) {
        const width = object.width * STAGE_WIDTH * OVERLAY_SCALE;
        const height = object.height * STAGE_HEIGHT * OVERLAY_SCALE;
        const left = ((toStageX(object.x, mirror) + (STAGE_WIDTH / 2)) * OVERLAY_SCALE) - (width / 2);
        const top = (((STAGE_HEIGHT / 2) - toStageY(object.y)) * OVERLAY_SCALE) - (height / 2);
        ctx.strokeStyle = OVERLAY_COLORS.object;
        ctx.lineWidth = 4;
        ctx.strokeRect(left, top, width, height);
        const known = OBJECT_LABELS.find(label => label.value === object.label);
        const name = known ?
            formatMessage({id: objectMessageId(known.value), default: known.ja, description: 'menu item'}) :
            object.label;
        ctx.font = `bold ${12 * OVERLAY_SCALE}px sans-serif`;
        ctx.textBaseline = 'top';
        const padding = 3 * OVERLAY_SCALE;
        const labelWidth = ctx.measureText(name).width + (padding * 2);
        const labelHeight = 16 * OVERLAY_SCALE;
        // Keep the name inside the stage when the box touches the top edge.
        const labelTop = Math.max(0, top - labelHeight);
        ctx.fillStyle = OVERLAY_COLORS.object;
        ctx.fillRect(left - 2, labelTop, labelWidth, labelHeight);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(name, left - 2 + padding, labelTop + (2 * OVERLAY_SCALE));
    }

    _drawDots (ctx, landmarks, color, radius, point) {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        landmarks.forEach(landmark => {
            const p = point(landmark);
            ctx.beginPath();
            ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        });
    }
}

export {ExtensionBlocks as default, ExtensionBlocks as blockClass};
