/** The few terms the service sends in English even in Hebrew. */
const WORDS: Record<string, string> = {
  'Field Goals Average': 'אחוז מהשדה', 'Three Points Average': 'אחוז משלוש', 'Free Throws Average': 'אחוז מהקו', 'Offensive Rebounds Average': 'ריבאונד התקפה', 'Defensive Rebounds Average': 'ריבאונד הגנה',
  'Walla Sports': 'וואלה', Substitution: 'חילוף', Woodwork: 'קורה',
  Quadriceps: 'פציעה בארבע ראשי', Ankle: 'פציעה בקרסול', Achilles: 'פציעה באכילס', Knee: 'פציעה בברך', Wrist: 'פציעה בשורש היד', Leg: 'פציעה ברגל', Shoulder: 'פציעה בכתף', Personal: 'סיבה אישית', Thumb: 'פציעה באגודל',
  Toe: 'פציעה בבוהן', Foot: 'פציעה בכף הרגל', Calf: 'פציעה בתאומים', Groin: 'פציעה במפשעה', Hamstring: 'פציעה בשריר הירך האחורי', Back: 'פציעה בגב', Hip: 'פציעה בירך', Hand: 'פציעה ביד', Finger: 'פציעה באצבע', Elbow: 'פציעה במרפק', Illness: 'מחלה', Concussion: 'זעזוע מוח', Hernia: 'בקע',
};
const ANY = new RegExp(`"(${Object.keys(WORDS).join('|')})"`, 'g');
export const inHebrew = (json: string) => json.replace(ANY, (_, w: string) => `"${WORDS[w]}"`);
