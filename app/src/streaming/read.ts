import { publicPage } from './publicPage';
import { fetch } from 'expo/fetch';
import type { Game } from '../api/types';
import { checkEvents } from './events';
import type { Schedule } from './schedules';
import { pages, parseSchedule, scan } from './schedules';

const read = (url: string) => publicPage(url, fetch);
export const readNextbet = async () => parseSchedule(pages[0], await read('https://' + pages[0]));
export const readSchedules = (primary: () => Promise<Schedule>) => scan(page => read('https://' + (page === 'liveball.to' ? 'liveball.to/he/' : page)), primary);
export const readEvents = (game: Game, data: Schedule[]) => checkEvents(game, data, read);
