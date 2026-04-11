import { Person, DisasterEvent } from '../types';

export const DISASTER_EVENTS: DisasterEvent[] = [
  {
    id: 'eq1',
    type: 'Earthquake',
    magnitude: 5.0,
    date: '4/11/2026',
    lat: -37.9140,
    lng: 145.1295,
    radiusRed: 300,
    radiusYellow: 650,
    radiusGreen: 1100,
  },
];

export const PEOPLE: Person[] = [
  {
    id: 'p1',
    name: 'Margaret Smith',
    contact: '0450 987 654',
    status: 'safe',
    lat: -37.9115,
    lng: 145.1270,
    color: '#f97316',
    initials: 'MS',
  },
  {
    id: 'p2',
    name: 'John Smith',
    contact: '0450 123 456',
    status: 'safe',
    lat: -37.9155,
    lng: 145.1320,
    color: '#3b82f6',
    initials: 'JS',
  },
  {
    id: 'p3',
    name: 'Sarah Lee',
    contact: '0450 555 789',
    status: 'danger',
    lat: -37.9090,
    lng: 145.1350,
    color: '#a855f7',
    initials: 'SL',
  },
];
