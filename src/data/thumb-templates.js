// plain: 픽셀화 '끔'(기본)일 때의 모습 = B·C 시안의 거친 PS1 느낌(pixel 4). crush: '켬'일 때 = A 시안처럼 굵은 픽셀(pixel 32). 시안마다 따로 고칠 수 있다.
// 공유 썸네일 시안 A/B/C (docs/references/share-thumbnail-handoff/templates/thumb-*.json 과 같은 값). 좌표는 장면 단위, 각도는 도.
export const THUMB_TEMPLATES = [
 {
  "id": "A",
  "plain": {
   "pixel": 4,
   "dither": {
    "on": true,
    "strength": 1,
    "levels": 16
   }
  },
  "name": "A · 선반 위로 빼꼼",
  "size": [
   1200,
   630
  ],
  "bg": "#b9cdb8",
  "pixel": 32,
  "dither": {
   "on": true,
   "strength": 0.8,
   "levels": 21
  },
  "camera": {
   "y": 0.64,
   "dist": 2.8
  },
  "ledge": {
   "y": -0.13,
   "tilt": -1,
   "color": "#9a7b6b"
  },
  "character": {
   "x": 0.18,
   "y": -0.83,
   "scale": 2.08,
   "tilt": -3,
   "yaw": 16,
   "pose": 2,
   "poseT": 0,
   "headRoll": -22,
   "headYaw": 6,
   "headPitch": -9,
   "lean": -9,
   "snap": 630
  },
  "bouquet": {
   "x": -0.74,
   "y": -0.69,
   "scale": 1.88,
   "tilt": -5,
   "yaw": -10,
   "snap": 550
  },
  "crush": {
   "pixel": 32,
   "dither": {
    "on": true,
    "strength": 0.8,
    "levels": 21
   }
  }
 },
 {
  "id": "B",
  "plain": {
   "pixel": 4,
   "dither": {
    "on": true,
    "strength": 1,
    "levels": 16
   }
  },
  "name": "B · 얼굴 가까이",
  "size": [
   1200,
   630
  ],
  "bg": "#b9cdb8",
  "pixel": 4,
  "dither": {
   "on": true,
   "strength": 1,
   "levels": 16
  },
  "camera": {
   "y": 0.75,
   "dist": 2.4
  },
  "ledge": {
   "y": -0.25,
   "tilt": -7,
   "color": "#9a7b6b"
  },
  "character": {
   "x": -0.4,
   "y": -1.15,
   "scale": 2.5,
   "tilt": -10,
   "yaw": 22,
   "pose": 0,
   "poseT": 0,
   "headRoll": 0,
   "headYaw": 0,
   "headPitch": 0,
   "lean": 0,
   "snap": 550
  },
  "bouquet": {
   "x": 1.37,
   "y": -0.74,
   "scale": 2.03,
   "tilt": 16,
   "yaw": -25,
   "snap": 550
  },
  "crush": {
   "pixel": 32,
   "dither": {
    "on": true,
    "strength": 0.8,
    "levels": 21
   }
  }
 },
 {
  "id": "C",
  "plain": {
   "pixel": 4,
   "dither": {
    "on": true,
    "strength": 1,
    "levels": 16
   }
  },
  "name": "C · 다발만 (캐릭터 없음)",
  "size": [
   1200,
   630
  ],
  "bg": "#b9cdb8",
  "pixel": 4,
  "dither": {
   "on": true,
   "strength": 1,
   "levels": 16
  },
  "camera": {
   "y": 0.75,
   "dist": 2.4
  },
  "ledge": {
   "y": -0.6,
   "tilt": -7,
   "color": "#9a7b6b"
  },
  "character": {
   "enabled": false,
   "x": 2,
   "y": -0.5,
   "scale": 1.5,
   "tilt": -10,
   "yaw": 22,
   "pose": 0,
   "poseT": 0,
   "headRoll": 0,
   "headYaw": 0,
   "headPitch": 0,
   "lean": 0,
   "snap": 550
  },
  "bouquet": {
   "x": 0.15,
   "y": 0.04,
   "scale": 1.4,
   "tilt": 16,
   "yaw": -25,
   "snap": 550
  },
  "crush": {
   "pixel": 32,
   "dither": {
    "on": true,
    "strength": 0.8,
    "levels": 21
   }
  }
 }
];
