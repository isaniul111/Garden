export type FlowerType =
  | 'sunflower'
  | 'red_rose'
  | 'pink_rose'
  | 'tulip'
  | 'daisy'
  | 'lavender'
  | 'cherry_blossom'
  | 'hibiscus'
  | 'marigold'
  | 'white_lily';

export interface FlowerSpeciesMeta {
  type: FlowerType;
  label: string;
  botanicalName: string;
  accentHex: string;
  meaning: string;
}

export type CharacterGender = 'male' | 'female';

export interface FlowerRecord {
  id: string;
  name: string;
  flowerType: FlowerType;
  positionX: number;
  positionY: number;
  positionZ: number;
  rotationY?: number;
  scale: number;
  albumId: string;
  description: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AlbumRecord {
  id: string;
  title: string;
  description: string;
  flowerId: string;
  coverImage: string;
  displayOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PhotoRecord {
  id: string;
  albumId: string;
  imageUrl: string;
  caption: string;
  story: string;
  memoryDate: string;
  displayOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PhotoCommentRecord {
  id: string;
  photoId: string;
  albumId: string;
  authorUid: string;
  authorName: string;
  text: string;
  createdAtText: string;
  createdAt?: unknown;
}

export interface UserProfile {
  uid: string;
  email: string;
  role: 'visitor' | 'admin';
  createdAt?: unknown;
}
