export type SafetyStatus = 'safe' | 'danger' | 'unknown';

export interface Person {
  id: string;
  name: string;
  contact: string;
  status: SafetyStatus;
  lat: number;
  lng: number;
  color: string;
  initials: string;
  avatarUrl?: string;
}

export interface DisasterEvent {
  id: string;
  type: string;
  magnitude: number;
  date: string;
  lat: number;
  lng: number;
  radiusRed: number;    // metres — danger
  radiusYellow: number; // metres — caution
  radiusGreen: number;  // metres — safer
}

export type TabName = 'Events' | 'Map' | 'Status' | 'Action';
