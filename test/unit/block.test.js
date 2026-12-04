import fs from "fs";
import path from "path";
import { blockClass } from "../../src/vm/extensions/block/index.js";
import { toStageX, toStageY } from "../../src/vm/extensions/block/stage-coordinates.js";
import translations from "../../src/vm/extensions/block/translations.json";

describe("blockClass", () => {
    const makeRuntime = (mirror = true) => ({
        formatMessage: function (msg) {
            return msg.default;
        },
        ioDevices: { video: { mirror } }
    });

    // A landmark list where landmark i sits at the given normalized position.
    const landmarks = (count, x, y) =>
        Array.from({ length: count }, () => ({ x, y, z: 0 }));

    const handResult = hands => ({
        landmarks: hands.map(h => landmarks(21, h.x, h.y)),
        handedness: hands.map(h => [{ categoryName: h.side, score: 0.9 }]),
        gestures: hands.map(h => [{ categoryName: h.gesture, score: 0.9 }])
    });

    test("should create an instance of blockClass", () => {
        const block = new blockClass(makeRuntime());
        expect(block).toBeInstanceOf(blockClass);
    });

    test("getInfo returns the extension id and blocks", () => {
        const block = new blockClass(makeRuntime());
        const info = block.getInfo();
        expect(info.id).toBe("mediapipe");
        expect(Array.isArray(info.blocks)).toBe(true);
    });

    test("every block has a method and every menu has an items method", () => {
        const block = new blockClass(makeRuntime());
        const info = block.getInfo();
        info.blocks
            .filter(b => typeof b === "object")
            .forEach(b => {
                expect(typeof block[b.opcode]).toBe("function");
                Object.values(b.arguments || {}).forEach(arg => {
                    if (arg.menu) expect(info.menus[arg.menu]).toBeDefined();
                });
            });
        Object.values(info.menus).forEach(menu => {
            const items = block[menu.items]();
            expect(items.length).toBeGreaterThan(0);
            items.forEach(item => expect(typeof item.value).toBe("string"));
        });
    });

    test("every message id has en / ja / ja-Hira translations", () => {
        const block = new blockClass(makeRuntime());
        const ids = new Set();
        block.runtime.formatMessage = msg => {
            ids.add(msg.id);
            return msg.default;
        };
        // formatMessage in the module is replaced by the constructor.
        const collector = new blockClass(block.runtime);
        const info = collector.getInfo();
        Object.values(info.menus).forEach(menu => collector[menu.items]());
        expect(ids.size).toBeGreaterThan(20);
        ["en", "ja", "ja-Hira"].forEach(locale => {
            ids.forEach(id => {
                expect(translations[locale]).toHaveProperty([id]);
            });
        });
    });

    test("WASM version matches the bundled @mediapipe/tasks-vision", () => {
        const pkg = JSON.parse(fs.readFileSync(
            path.resolve(__dirname, "../../node_modules/@mediapipe/tasks-vision/package.json"),
            "utf-8"
        ));
        expect(blockClass.TASKS_VISION_VERSION).toBe(pkg.version);
    });

    test("normalized coordinates convert to stage coordinates", () => {
        // not mirrored: image left edge is stage left edge
        expect(toStageX(0, false)).toBe(-240);
        expect(toStageX(1, false)).toBe(240);
        // mirrored: image left edge is stage right edge
        expect(toStageX(0, true)).toBe(240);
        expect(toStageX(1, true)).toBe(-240);
        expect(toStageX(0.5, true)).toBeCloseTo(0);
        // image top is stage top
        expect(toStageY(0)).toBe(180);
        expect(toStageY(1)).toBe(-180);
    });

    test("reporters are empty before anything is detected", () => {
        const block = new blockClass(makeRuntime());
        expect(block.handCount()).toBe(0);
        expect(block.faceCount()).toBe(0);
        expect(block.poseCount()).toBe(0);
        expect(block.handPosition({ HAND: "1", PART: "8", AXIS: "x" })).toBe("");
        expect(block.handGesture({ HAND: "1" })).toBe("");
        expect(block.isHandGesture({ HAND: "1", GESTURE: "Open_Palm" })).toBe(false);
        expect(block.whenGesture({ GESTURE: "Open_Palm" })).toBe(false);
        expect(block.isObjectFound({ OBJECT: "cat" })).toBe(false);
        expect(block.objectCount({ OBJECT: "cat" })).toBe(0);
        expect(block.facePosition({ FACE: 1, PART: "1", AXIS: "x" })).toBe("");
        expect(block.faceExpression({ FACE: 1, EXPRESSION: "smile" })).toBe(0);
        expect(block.posePosition({ PERSON: 1, PART: "0", AXIS: "y" })).toBe("");
    });

    test("hands are numbered from the left of the mirrored stage", () => {
        const block = new blockClass(makeRuntime(true));
        // Image x 0.25 is stage x +120 when mirrored, image x 0.75 is -120.
        block._setResult("hand", handResult([
            { x: 0.25, y: 0.5, side: "Left", gesture: "Open_Palm" },
            { x: 0.75, y: 0.25, side: "Right", gesture: "Victory" }
        ]));
        expect(block.handCount()).toBe(2);
        expect(block.handPosition({ HAND: "1", PART: "8", AXIS: "x" })).toBe(-120);
        expect(block.handPosition({ HAND: "1", PART: "8", AXIS: "y" })).toBe(90);
        expect(block.handPosition({ HAND: "2", PART: "8", AXIS: "x" })).toBe(120);
        expect(block.handPosition({ HAND: "2", PART: "8", AXIS: "y" })).toBe(0);
        expect(block.handGesture({ HAND: "1" })).toBe("チョキ");
        expect(block.handGesture({ HAND: "2" })).toBe("パー");
    });

    test("hands are numbered from the left without mirroring too", () => {
        const block = new blockClass(makeRuntime(false));
        block._setResult("hand", handResult([
            { x: 0.75, y: 0.5, side: "Left", gesture: "Open_Palm" },
            { x: 0.25, y: 0.5, side: "Right", gesture: "Victory" }
        ]));
        expect(block.handPosition({ HAND: "1", PART: "0", AXIS: "x" })).toBe(-120);
        expect(block.handPosition({ HAND: "2", PART: "0", AXIS: "x" })).toBe(120);
    });

    test("hands can be chosen by right / left", () => {
        const block = new blockClass(makeRuntime(true));
        block._setResult("hand", handResult([
            { x: 0.25, y: 0.5, side: "Left", gesture: "Closed_Fist" }
        ]));
        expect(block.handPosition({ HAND: "left", PART: "0", AXIS: "x" })).toBe(120);
        expect(block.handPosition({ HAND: "right", PART: "0", AXIS: "x" })).toBe("");
        expect(block.isHandGesture({ HAND: "left", GESTURE: "Closed_Fist" })).toBe(true);
        expect(block.isHandGesture({ HAND: "left", GESTURE: "Open_Palm" })).toBe(false);
        expect(block.isHandGesture({ HAND: "right", GESTURE: "Closed_Fist" })).toBe(false);
        expect(block.whenGesture({ GESTURE: "Closed_Fist" })).toBe(true);
    });

    test("an unrecognized gesture reports an empty name", () => {
        const block = new blockClass(makeRuntime());
        block._setResult("hand", handResult([
            { x: 0.5, y: 0.5, side: "Right", gesture: "None" }
        ]));
        expect(block.handGesture({ HAND: "1" })).toBe("");
        expect(block.whenGesture({ GESTURE: "Open_Palm" })).toBe(false);
    });

    test("a landmark number outside the model reports empty", () => {
        const block = new blockClass(makeRuntime());
        block._setResult("hand", handResult([
            { x: 0.5, y: 0.5, side: "Right", gesture: "None" }
        ]));
        expect(block.handPosition({ HAND: "1", PART: "20", AXIS: "x" })).toBeCloseTo(0);
        expect(block.handPosition({ HAND: "1", PART: "21", AXIS: "x" })).toBe("");
        expect(block.handPosition({ HAND: "3", PART: "0", AXIS: "x" })).toBe("");
        expect(block.handPosition({ HAND: "0", PART: "0", AXIS: "x" })).toBe("");
    });

    test("face positions and expressions", () => {
        const block = new blockClass(makeRuntime(true));
        block._setResult("face", {
            faceLandmarks: [landmarks(478, 0.25, 0.75)],
            faceBlendshapes: [{
                categories: [
                    { categoryName: "mouthSmileLeft", score: 0.8 },
                    { categoryName: "mouthSmileRight", score: 0.6 },
                    { categoryName: "jawOpen", score: 0.255 }
                ]
            }]
        });
        expect(block.faceCount()).toBe(1);
        expect(block.facePosition({ FACE: 1, PART: "1", AXIS: "x" })).toBe(120);
        expect(block.facePosition({ FACE: 1, PART: "473", AXIS: "y" })).toBe(-90);
        expect(block.facePosition({ FACE: 2, PART: "1", AXIS: "x" })).toBe("");
        // smile is the average of the left and right mouth corners
        expect(block.faceExpression({ FACE: 1, EXPRESSION: "smile" })).toBe(70);
        expect(block.faceExpression({ FACE: 1, EXPRESSION: "jawOpen" })).toBe(26);
        // a blendshape missing from the result counts as 0
        expect(block.faceExpression({ FACE: 1, EXPRESSION: "browUp" })).toBe(0);
        expect(block.faceExpression({ FACE: 1, EXPRESSION: "bogus" })).toBe(0);
    });

    test("faces without blendshapes still report positions", () => {
        const block = new blockClass(makeRuntime());
        block._setResult("face", { faceLandmarks: [landmarks(478, 0.5, 0.5)] });
        expect(block.faceCount()).toBe(1);
        expect(block.faceExpression({ FACE: 1, EXPRESSION: "smile" })).toBe(0);
    });

    test("pose positions", () => {
        const block = new blockClass(makeRuntime(true));
        block._setResult("pose", {
            landmarks: [landmarks(33, 0.9, 0.1), landmarks(33, 0.1, 0.9)]
        });
        expect(block.poseCount()).toBe(2);
        // person 1 is the one on the left of the mirrored stage (image x 0.9)
        expect(block.posePosition({ PERSON: 1, PART: "0", AXIS: "x" })).toBe(-192);
        expect(block.posePosition({ PERSON: 1, PART: "0", AXIS: "y" })).toBe(144);
        expect(block.posePosition({ PERSON: 2, PART: "16", AXIS: "x" })).toBe(192);
    });

    const objectResult = objects => ({
        detections: objects.map(o => ({
            categories: [{ categoryName: o.name, score: o.score }],
            boundingBox: { originX: o.box[0], originY: o.box[1], width: o.box[2], height: o.box[3] },
            keypoints: []
        }))
    });
    const frame = { videoWidth: 640, videoHeight: 480 };

    test("object menu lists the 80 kinds with dog and cat first", () => {
        const block = new blockClass(makeRuntime());
        const items = block.getObjectMenu();
        expect(items.length).toBe(80);
        expect(new Set(items.map(item => item.value)).size).toBe(80);
        expect(items[0]).toEqual({ text: "犬", value: "dog" });
        expect(items[1]).toEqual({ text: "猫", value: "cat" });
    });

    test("an object reports its box center and size in stage units", () => {
        const block = new blockClass(makeRuntime(false));
        // box 160x120 px at (80, 60) in a 640x480 frame: center (160, 120)
        block._setResult("object", objectResult([
            { name: "dog", score: 0.8, box: [80, 60, 160, 120] }
        ]), frame);
        expect(block.whenObjectFound({ OBJECT: "dog" })).toBe(true);
        expect(block.whenObjectFound({ OBJECT: "cat" })).toBe(false);
        expect(block.isObjectFound({ OBJECT: "dog" })).toBe(true);
        expect(block.isObjectFound({ OBJECT: "cat" })).toBe(false);
        expect(block.objectValue({ OBJECT: "dog", NUMBER: 1, VALUE: "x" })).toBe(-120);
        expect(block.objectValue({ OBJECT: "dog", NUMBER: 1, VALUE: "y" })).toBe(90);
        expect(block.objectValue({ OBJECT: "dog", NUMBER: 1, VALUE: "width" })).toBe(120);
        expect(block.objectValue({ OBJECT: "dog", NUMBER: 1, VALUE: "height" })).toBe(90);
        expect(block.objectValue({ OBJECT: "cat", NUMBER: 1, VALUE: "x" })).toBe("");
        expect(block.objectValue({ OBJECT: "cat", NUMBER: 1, VALUE: "width" })).toBe("");
    });

    test("object x follows the mirrored video", () => {
        const block = new blockClass(makeRuntime(true));
        block._setResult("object", objectResult([
            { name: "cat", score: 0.8, box: [80, 60, 160, 120] }
        ]), frame);
        expect(block.objectValue({ OBJECT: "cat", NUMBER: 1, VALUE: "x" })).toBe(120);
        expect(block.objectValue({ OBJECT: "cat", NUMBER: 1, VALUE: "width" })).toBe(120);
    });

    test("things of a kind are counted and numbered from the left", () => {
        const block = new blockClass(makeRuntime(false));
        // The more certain dog is on the right: numbering follows position, not score.
        block._setResult("object", objectResult([
            { name: "dog", score: 0.9, box: [320, 240, 320, 240] },
            { name: "cat", score: 0.7, box: [0, 240, 64, 48] },
            { name: "dog", score: 0.6, box: [0, 0, 64, 48] }
        ]), frame);
        expect(block.objectCount({ OBJECT: "dog" })).toBe(2);
        expect(block.objectCount({ OBJECT: "cat" })).toBe(1);
        expect(block.objectCount({ OBJECT: "bird" })).toBe(0);
        expect(block.objectValue({ OBJECT: "dog", NUMBER: 1, VALUE: "x" })).toBe(-216);
        expect(block.objectValue({ OBJECT: "dog", NUMBER: 1, VALUE: "width" })).toBe(48);
        expect(block.objectValue({ OBJECT: "dog", NUMBER: 2, VALUE: "x" })).toBe(120);
        expect(block.objectValue({ OBJECT: "dog", NUMBER: 2, VALUE: "width" })).toBe(240);
        expect(block.objectValue({ OBJECT: "cat", NUMBER: 1, VALUE: "width" })).toBe(48);
        // numbers outside 1..count report empty
        expect(block.objectValue({ OBJECT: "dog", NUMBER: 3, VALUE: "x" })).toBe("");
        expect(block.objectValue({ OBJECT: "dog", NUMBER: 0, VALUE: "x" })).toBe("");
        expect(block.objectValue({ OBJECT: "cat", NUMBER: 2, VALUE: "x" })).toBe("");
    });

    test("numbering from the left follows the mirrored video", () => {
        const block = new blockClass(makeRuntime(true));
        block._setResult("object", objectResult([
            { name: "dog", score: 0.9, box: [320, 240, 320, 240] },
            { name: "dog", score: 0.6, box: [0, 0, 64, 48] }
        ]), frame);
        // mirrored: the dog at the right of the image is on the left of the stage
        expect(block.objectValue({ OBJECT: "dog", NUMBER: 1, VALUE: "x" })).toBe(-120);
        expect(block.objectValue({ OBJECT: "dog", NUMBER: 2, VALUE: "x" })).toBe(216);
    });

    test("a box reaching outside the frame is clipped to it", () => {
        const block = new blockClass(makeRuntime(false));
        block._setResult("object", objectResult([
            { name: "person", score: 0.9, box: [-64, -48, 384, 288] }
        ]), frame);
        // visible part: 0..320 x 0..240
        expect(block.objectValue({ OBJECT: "person", NUMBER: 1, VALUE: "width" })).toBe(240);
        expect(block.objectValue({ OBJECT: "person", NUMBER: 1, VALUE: "height" })).toBe(180);
        expect(block.objectValue({ OBJECT: "person", NUMBER: 1, VALUE: "x" })).toBe(-120);
        expect(block.objectValue({ OBJECT: "person", NUMBER: 1, VALUE: "y" })).toBe(90);
    });

    test("other spellings of a label match the menu value", () => {
        const block = new blockClass(makeRuntime(false));
        block._setResult("object", objectResult([
            { name: "Cell_Phone", score: 0.9, box: [0, 0, 64, 48] },
            { name: "sofa", score: 0.8, box: [0, 0, 64, 48] }
        ]), frame);
        expect(block.whenObjectFound({ OBJECT: "cell phone" })).toBe(true);
        expect(block.whenObjectFound({ OBJECT: "couch" })).toBe(true);
    });

    test("object results are empty without a frame size or detections", () => {
        const block = new blockClass(makeRuntime());
        block._setResult("object", objectResult([
            { name: "dog", score: 0.8, box: [80, 60, 160, 120] }
        ]), frame);
        block._setResult("object", { detections: [] }, frame);
        expect(block.whenObjectFound({ OBJECT: "dog" })).toBe(false);
        expect(block.isObjectFound({ OBJECT: "dog" })).toBe(false);
        block._setResult("object", objectResult([
            { name: "dog", score: 0.8, box: [80, 60, 160, 120] }
        ]), undefined);
        expect(block.whenObjectFound({ OBJECT: "dog" })).toBe(false);
    });

    test("stopping a detector clears its results only", () => {
        const block = new blockClass(makeRuntime());
        block._setResult("hand", handResult([
            { x: 0.5, y: 0.5, side: "Right", gesture: "Open_Palm" }
        ]));
        block._setResult("pose", { landmarks: [landmarks(33, 0.5, 0.5)] });
        block._enabled.hand = true;
        block._enabled.pose = true;
        block.stopDetection({ KIND: "hand" });
        expect(block._enabled.hand).toBe(false);
        expect(block.handCount()).toBe(0);
        expect(block.poseCount()).toBe(1);
        // an unknown kind is ignored
        block.stopDetection({ KIND: "bogus" });
        expect(block.poseCount()).toBe(1);
    });

    test("an empty result clears earlier detections", () => {
        const block = new blockClass(makeRuntime());
        block._setResult("hand", handResult([
            { x: 0.5, y: 0.5, side: "Right", gesture: "Open_Palm" }
        ]));
        block._setResult("hand", { landmarks: [], handedness: [], gestures: [] });
        expect(block.handCount()).toBe(0);
    });

    test("turning the video off clears detections", () => {
        const runtime = makeRuntime();
        runtime.ioDevices.video.disableVideo = jest.fn();
        const block = new blockClass(runtime);
        block._setResult("hand", handResult([
            { x: 0.5, y: 0.5, side: "Right", gesture: "Open_Palm" }
        ]));
        block.videoToggle({ VIDEO_STATE: "off" });
        expect(runtime.ioDevices.video.disableVideo).toHaveBeenCalled();
        expect(block.handCount()).toBe(0);
    });

    test("video on mirrors, flipped does not, and a refused camera is not an error", async () => {
        const runtime = makeRuntime();
        runtime.ioDevices.video.enableVideo = jest.fn(() => Promise.reject(new Error("denied")));
        const block = new blockClass(runtime);
        await expect(block.videoToggle({ VIDEO_STATE: "on-flipped" })).resolves.toBeUndefined();
        expect(runtime.ioDevices.video.mirror).toBe(false);
        await block.videoToggle({ VIDEO_STATE: "on" });
        expect(runtime.ioDevices.video.mirror).toBe(true);
    });

    test("video transparency is clamped to 0..100", () => {
        const runtime = makeRuntime();
        runtime.ioDevices.video.setPreviewGhost = jest.fn();
        const block = new blockClass(runtime);
        block.setVideoTransparency({ TRANSPARENCY: 150 });
        expect(runtime.ioDevices.video.setPreviewGhost).toHaveBeenLastCalledWith(100);
        block.setVideoTransparency({ TRANSPARENCY: -5 });
        expect(runtime.ioDevices.video.setPreviewGhost).toHaveBeenLastCalledWith(0);
    });

    test("blocks do not throw without a video device", () => {
        const block = new blockClass({ formatMessage: msg => msg.default });
        expect(() => block.videoToggle({ VIDEO_STATE: "on" })).not.toThrow();
        expect(() => block.setVideoTransparency({ TRANSPARENCY: 50 })).not.toThrow();
        expect(() => block.setLandmarksVisible({ MODE: "show" })).not.toThrow();
    });
});
