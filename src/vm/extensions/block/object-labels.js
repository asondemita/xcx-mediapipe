/**
 * The 80 kinds of things the MediaPipe object detector (EfficientDet-Lite0,
 * trained on COCO) can tell apart, in menu order: the ones children reach
 * for first, then roughly grouped by theme.
 * `value` is the label the model reports; `ja` / `hira` / `en` are the names
 * shown in the menu.
 * @type {Array.<{value: string, ja: string, hira: string, en: string}>}
 */
const OBJECT_LABELS = [
    {value: 'dog', ja: '犬', hira: 'いぬ', en: 'dog'},
    {value: 'cat', ja: '猫', hira: 'ねこ', en: 'cat'},
    {value: 'person', ja: '人', hira: 'ひと', en: 'person'},
    {value: 'bird', ja: '鳥', hira: 'とり', en: 'bird'},
    {value: 'horse', ja: '馬', hira: 'うま', en: 'horse'},
    {value: 'sheep', ja: '羊', hira: 'ひつじ', en: 'sheep'},
    {value: 'cow', ja: '牛', hira: 'うし', en: 'cow'},
    {value: 'elephant', ja: 'ゾウ', hira: 'ぞう', en: 'elephant'},
    {value: 'bear', ja: 'クマ', hira: 'くま', en: 'bear'},
    {value: 'zebra', ja: 'シマウマ', hira: 'しまうま', en: 'zebra'},
    {value: 'giraffe', ja: 'キリン', hira: 'きりん', en: 'giraffe'},
    {value: 'teddy bear', ja: 'ぬいぐるみのクマ', hira: 'ぬいぐるみのくま', en: 'teddy bear'},
    {value: 'cup', ja: 'コップ', hira: 'こっぷ', en: 'cup'},
    {value: 'bottle', ja: 'ボトル', hira: 'ぼとる', en: 'bottle'},
    {value: 'wine glass', ja: 'ワイングラス', hira: 'わいんぐらす', en: 'wine glass'},
    {value: 'bowl', ja: 'おわん', hira: 'おわん', en: 'bowl'},
    {value: 'fork', ja: 'フォーク', hira: 'ふぉーく', en: 'fork'},
    {value: 'knife', ja: 'ナイフ', hira: 'ないふ', en: 'knife'},
    {value: 'spoon', ja: 'スプーン', hira: 'すぷーん', en: 'spoon'},
    {value: 'banana', ja: 'バナナ', hira: 'ばなな', en: 'banana'},
    {value: 'apple', ja: 'りんご', hira: 'りんご', en: 'apple'},
    {value: 'orange', ja: 'オレンジ', hira: 'おれんじ', en: 'orange'},
    {value: 'broccoli', ja: 'ブロッコリー', hira: 'ぶろっこりー', en: 'broccoli'},
    {value: 'carrot', ja: 'にんじん', hira: 'にんじん', en: 'carrot'},
    {value: 'sandwich', ja: 'サンドイッチ', hira: 'さんどいっち', en: 'sandwich'},
    {value: 'hot dog', ja: 'ホットドッグ', hira: 'ほっとどっぐ', en: 'hot dog'},
    {value: 'pizza', ja: 'ピザ', hira: 'ぴざ', en: 'pizza'},
    {value: 'donut', ja: 'ドーナツ', hira: 'どーなつ', en: 'donut'},
    {value: 'cake', ja: 'ケーキ', hira: 'けーき', en: 'cake'},
    {value: 'book', ja: '本', hira: 'ほん', en: 'book'},
    {value: 'scissors', ja: 'はさみ', hira: 'はさみ', en: 'scissors'},
    {value: 'clock', ja: '時計', hira: 'とけい', en: 'clock'},
    {value: 'vase', ja: '花びん', hira: 'かびん', en: 'vase'},
    {value: 'toothbrush', ja: '歯ブラシ', hira: 'はぶらし', en: 'toothbrush'},
    {value: 'hair drier', ja: 'ドライヤー', hira: 'どらいやー', en: 'hair drier'},
    {value: 'cell phone', ja: 'スマートフォン', hira: 'すまーとふぉん', en: 'cell phone'},
    {value: 'laptop', ja: 'ノートパソコン', hira: 'のーとぱそこん', en: 'laptop'},
    {value: 'keyboard', ja: 'キーボード', hira: 'きーぼーど', en: 'keyboard'},
    {value: 'mouse', ja: 'マウス', hira: 'まうす', en: 'mouse'},
    {value: 'remote', ja: 'リモコン', hira: 'りもこん', en: 'remote'},
    {value: 'tv', ja: 'テレビ', hira: 'てれび', en: 'tv'},
    {value: 'backpack', ja: 'リュックサック', hira: 'りゅっくさっく', en: 'backpack'},
    {value: 'handbag', ja: 'ハンドバッグ', hira: 'はんどばっぐ', en: 'handbag'},
    {value: 'suitcase', ja: 'スーツケース', hira: 'すーつけーす', en: 'suitcase'},
    {value: 'umbrella', ja: 'かさ', hira: 'かさ', en: 'umbrella'},
    {value: 'tie', ja: 'ネクタイ', hira: 'ねくたい', en: 'tie'},
    {value: 'chair', ja: 'いす', hira: 'いす', en: 'chair'},
    {value: 'couch', ja: 'ソファ', hira: 'そふぁ', en: 'couch'},
    {value: 'bed', ja: 'ベッド', hira: 'べっど', en: 'bed'},
    {value: 'dining table', ja: 'テーブル', hira: 'てーぶる', en: 'dining table'},
    {value: 'potted plant', ja: '鉢植え', hira: 'はちうえ', en: 'potted plant'},
    {value: 'toilet', ja: 'トイレ', hira: 'といれ', en: 'toilet'},
    {value: 'sink', ja: '流し台', hira: 'ながしだい', en: 'sink'},
    {value: 'refrigerator', ja: '冷蔵庫', hira: 'れいぞうこ', en: 'refrigerator'},
    {value: 'microwave', ja: '電子レンジ', hira: 'でんしれんじ', en: 'microwave'},
    {value: 'oven', ja: 'オーブン', hira: 'おーぶん', en: 'oven'},
    {value: 'toaster', ja: 'トースター', hira: 'とーすたー', en: 'toaster'},
    {value: 'sports ball', ja: 'ボール', hira: 'ぼーる', en: 'sports ball'},
    {value: 'frisbee', ja: 'フリスビー', hira: 'ふりすびー', en: 'frisbee'},
    {value: 'kite', ja: 'たこ', hira: 'たこ', en: 'kite'},
    {value: 'baseball bat', ja: '野球のバット', hira: 'やきゅうのばっと', en: 'baseball bat'},
    {value: 'baseball glove', ja: '野球のグローブ', hira: 'やきゅうのぐろーぶ', en: 'baseball glove'},
    {value: 'tennis racket', ja: 'テニスラケット', hira: 'てにすらけっと', en: 'tennis racket'},
    {value: 'skateboard', ja: 'スケートボード', hira: 'すけーとぼーど', en: 'skateboard'},
    {value: 'surfboard', ja: 'サーフボード', hira: 'さーふぼーど', en: 'surfboard'},
    {value: 'skis', ja: 'スキー板', hira: 'すきーいた', en: 'skis'},
    {value: 'snowboard', ja: 'スノーボード', hira: 'すのーぼーど', en: 'snowboard'},
    {value: 'bicycle', ja: '自転車', hira: 'じてんしゃ', en: 'bicycle'},
    {value: 'motorcycle', ja: 'オートバイ', hira: 'おーとばい', en: 'motorcycle'},
    {value: 'car', ja: '車', hira: 'くるま', en: 'car'},
    {value: 'bus', ja: 'バス', hira: 'ばす', en: 'bus'},
    {value: 'truck', ja: 'トラック', hira: 'とらっく', en: 'truck'},
    {value: 'train', ja: '電車', hira: 'でんしゃ', en: 'train'},
    {value: 'airplane', ja: '飛行機', hira: 'ひこうき', en: 'airplane'},
    {value: 'boat', ja: '船', hira: 'ふね', en: 'boat'},
    {value: 'traffic light', ja: '信号機', hira: 'しんごうき', en: 'traffic light'},
    {value: 'stop sign', ja: '止まれの標識', hira: 'とまれのひょうしき', en: 'stop sign'},
    {value: 'fire hydrant', ja: '消火栓', hira: 'しょうかせん', en: 'fire hydrant'},
    {value: 'parking meter', ja: 'パーキングメーター', hira: 'ぱーきんぐめーたー', en: 'parking meter'},
    {value: 'bench', ja: 'ベンチ', hira: 'べんち', en: 'bench'}
];

/**
 * Other spellings of the same COCO classes used by some label maps.
 * @type {object}
 */
const LABEL_ALIASES = {
    'aeroplane': 'airplane',
    'motorbike': 'motorcycle',
    'sofa': 'couch',
    'tvmonitor': 'tv',
    'pottedplant': 'potted plant',
    'diningtable': 'dining table',
    'cellphone': 'cell phone',
    'mobile phone': 'cell phone',
    'hair dryer': 'hair drier',
    'doughnut': 'donut'
};

/**
 * Bring a label reported by the model to the spelling used in OBJECT_LABELS.
 * @param {string} label - category name from the detector.
 * @returns {string} - normalized label.
 */
const normalizeLabel = label => {
    const key = String(label || '').trim()
        .toLowerCase()
        .replace(/_/g, ' ');
    return LABEL_ALIASES[key] || key;
};

/**
 * @param {string} value - a label of OBJECT_LABELS.
 * @returns {string} - id of its translation message.
 */
const objectMessageId = value => `mediapipe.object.${value.replace(/ /g, '_')}`;

export {OBJECT_LABELS, normalizeLabel, objectMessageId};
