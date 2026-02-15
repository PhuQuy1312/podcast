
export interface VoiceProfile {
  id: string;
  name: string;
  gender: 'Male' | 'Female';
  description: string;
  voiceName: string; // The actual API voice identifier
}

export interface CharacterMapping {
  name: string;
  voiceId: string;
  speed: number;
}

export const VOICE_PROFILES: VoiceProfile[] = [
  // Females
  { id: 'f1', name: 'Kore', gender: 'Female', description: 'Calm, Professional & Clear', voiceName: 'Kore' },
  { id: 'f2', name: 'Zephyr', gender: 'Female', description: 'Soft, Airy & Gentle', voiceName: 'Zephyr' },
  { id: 'f3', name: 'Aoide', gender: 'Female', description: 'Melodic, Warm & Friendly', voiceName: 'Kore' },
  { id: 'f4', name: 'Eos', gender: 'Female', description: 'Bright, Energetic & Young', voiceName: 'Zephyr' },
  { id: 'f5', name: 'Selene', gender: 'Female', description: 'Mystical, Deep & Sophisticated', voiceName: 'Kore' },
  // Males
  { id: 'm1', name: 'Puck', gender: 'Male', description: 'Playful, Energetic & Quick', voiceName: 'Puck' },
  { id: 'm2', name: 'Charon', gender: 'Male', description: 'Deep, Bold & Authoritative', voiceName: 'Charon' },
  { id: 'm3', name: 'Fenrir', gender: 'Male', description: 'Gruff, Strong & Intense', voiceName: 'Fenrir' },
  { id: 'm4', name: 'Orpheus', gender: 'Male', description: 'Poetic, Smooth & Expressive', voiceName: 'Puck' },
  { id: 'm5', name: 'Hermes', gender: 'Male', description: 'Witty, Sharp & Fast-paced', voiceName: 'Charon' },
];

export interface ScriptLine {
  character: string;
  text: string;
}
