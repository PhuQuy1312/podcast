
import React, { useState, useEffect, useRef } from 'react';
import { CharacterMapping, VOICE_PROFILES } from './types';
import { generateDialogueAudio, generatePreviewAudio } from './services/geminiTTS';
import { decodeBase64, decodeAudioData, audioBufferToWav } from './utils/audioUtils';

const DEFAULT_SCRIPT = `Alice: Hey Bob, did you see that new AI model?
Bob: I did! It sounds incredibly realistic, doesn't it?
Alice: Absolutely. I'm using it to generate a podcast right now.
Bob: That's amazing. Technology is moving so fast!`;

export default function App() {
  const [script, setScript] = useState(DEFAULT_SCRIPT);
  const [characters, setCharacters] = useState<string[]>([]);
  const [mappings, setMappings] = useState<CharacterMapping[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState<{ message: string; type: 'quota' | 'server' | 'generic' } | null>(null);
  
  const audioContextRef = useRef<AudioContext | null>(null);

  // Parse characters from script
  useEffect(() => {
    const lines = script.split('\n');
    const detected = new Set<string>();
    lines.forEach(line => {
      const match = line.match(/^([^:]+):/);
      if (match) {
        detected.add(match[1].trim());
      }
    });
    
    const charList = Array.from(detected);
    setCharacters(charList);
    
    // Update mappings if characters changed
    setMappings(prev => {
      const newMappings = charList.slice(0, 2).map((char, index) => {
        const existing = prev.find(p => p.name === char);
        if (existing) return existing;
        return { 
          name: char, 
          voiceId: VOICE_PROFILES[index % VOICE_PROFILES.length].id,
          speed: 5 
        };
      });
      return newMappings;
    });
  }, [script]);

  const parseError = (err: any): { message: string; type: 'quota' | 'server' | 'generic' } => {
    const msg = err?.message || String(err);
    if (msg.includes('429') || msg.toLowerCase().includes('quota') || msg.toLowerCase().includes('rate limit')) {
      return {
        message: "Quota exceeded. You've sent too many requests too quickly. Please wait a minute before trying again.",
        type: 'quota'
      };
    }
    if (msg.includes('500') || msg.includes('Rpc failed') || msg.includes('xhr error') || msg.includes('503')) {
      return {
        message: "The server encountered an error or timed out. This often happens if the script is too long for a single generation. Try shortening your script or try again in a few seconds.",
        type: 'server'
      };
    }
    return {
      message: msg || "An unexpected error occurred during generation.",
      type: 'generic'
    };
  };

  const playAudioData = async (base64Audio: string) => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }

    const audioData = decodeBase64(base64Audio);
    const audioBuffer = await decodeAudioData(audioData, audioContextRef.current);
    
    const source = audioContextRef.current.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(audioContextRef.current.destination);
    source.start();
    
    return audioBuffer;
  };

  const handlePreview = async (mapping: CharacterMapping) => {
    setPreviewingId(mapping.name);
    setError(null);
    try {
      const base64Audio = await generatePreviewAudio(mapping.voiceId, mapping.speed);
      if (base64Audio) {
        await playAudioData(base64Audio);
      }
    } catch (err: any) {
      setError(parseError(err));
    } finally {
      setPreviewingId(null);
    }
  };

  const handleGenerate = async () => {
    if (mappings.length < 2) {
      setError({ message: "Please ensure the script contains at least two characters (e.g., 'Alice: Text').", type: 'generic' });
      return;
    }

    setIsGenerating(true);
    setError(null);
    setAudioUrl(null);

    try {
      const base64Audio = await generateDialogueAudio(script, mappings);
      if (!base64Audio) {
        throw new Error("No audio data returned from Gemini.");
      }

      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }

      const audioData = decodeBase64(base64Audio);
      const audioBuffer = await decodeAudioData(audioData, audioContextRef.current);
      const wavBlob = audioBufferToWav(audioBuffer);
      const url = URL.createObjectURL(wavBlob);
      setAudioUrl(url);
    } catch (err: any) {
      console.error(err);
      setError(parseError(err));
    } finally {
      setIsGenerating(false);
    }
  };

  const updateVoice = (name: string, voiceId: string) => {
    setMappings(prev => prev.map(m => m.name === name ? { ...m, voiceId } : m));
  };

  const updateSpeed = (name: string, speed: number) => {
    setMappings(prev => prev.map(m => m.name === name ? { ...m, speed } : m));
  };

  return (
    <div className="min-h-screen flex flex-col items-center p-4 md:p-8">
      <header className="w-full max-w-4xl mb-8 text-center">
        <h1 className="text-4xl font-bold text-slate-800 mb-2 tracking-tight">Gemini Dialogue Studio</h1>
        <p className="text-slate-500 text-lg">Create lifelike conversations with 10 unique voice personas.</p>
      </header>

      <main className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Sidebar / Configuration */}
        <section className="lg:col-span-1 space-y-6">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
            <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">Voice Settings</h2>
            
            {characters.length === 0 ? (
              <p className="text-sm text-slate-400 italic">Enter a script to see characters.</p>
            ) : (
              <div className="space-y-6">
                {mappings.map((m, idx) => (
                  <div key={m.name} className="flex flex-col gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <div className="flex justify-between items-center">
                      <label className="text-sm font-bold text-slate-700 truncate mr-2">
                        {m.name}
                      </label>
                      <span className="text-[10px] bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full font-semibold">
                        SPEAKER {idx + 1}
                      </span>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">Voice & Personality</p>
                        <button
                          onClick={() => handlePreview(m)}
                          disabled={previewingId !== null}
                          className={`text-[10px] font-bold uppercase tracking-tight flex items-center gap-1 transition-colors ${
                            previewingId === m.name 
                              ? 'text-blue-400 cursor-not-allowed' 
                              : 'text-blue-600 hover:text-blue-700'
                          }`}
                        >
                          {previewingId === m.name ? (
                            <span className="w-2 h-2 border-2 border-blue-400 border-t-transparent rounded-full animate-spin"></span>
                          ) : (
                            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M9.383 3.076A1 1 0 0110 4v12a1 1 0 01-1.707.707L4.586 13H2a1 1 0 01-1-1V8a1 1 0 011-1h2.586l3.707-3.707a1 1 0 011.09-.217zM14.657 14.828a1 1 0 01-1.414-1.414 5 5 0 000-7.072 1 1 0 011.414-1.414 7 7 0 010 9.9z" clipRule="evenodd" />
                            </svg>
                          )}
                          {previewingId === m.name ? 'Loading' : 'Preview'}
                        </button>
                      </div>
                      <select
                        value={m.voiceId}
                        onChange={(e) => updateVoice(m.name, e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2 py-2 text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                      >
                        <optgroup label="Female Voices">
                          {VOICE_PROFILES.filter(v => v.gender === 'Female').map(v => (
                            <option key={v.id} value={v.id}>{v.name} - {v.description}</option>
                          ))}
                        </optgroup>
                        <optgroup label="Male Voices">
                          {VOICE_PROFILES.filter(v => v.gender === 'Male').map(v => (
                            <option key={v.id} value={v.id}>{v.name} - {v.description}</option>
                          ))}
                        </optgroup>
                      </select>
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">Speaking Speed</p>
                        <span className="text-[10px] font-mono font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">
                          Level {m.speed}
                        </span>
                      </div>
                      <div className="px-1">
                        <input
                          type="range"
                          min="1"
                          max="10"
                          step="1"
                          value={m.speed}
                          onChange={(e) => updateSpeed(m.name, parseInt(e.target.value, 10))}
                          className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                        />
                        <div className="flex justify-between mt-1 px-0.5">
                          <span className="text-[8px] font-medium text-slate-400">Slow</span>
                          <span className="text-[8px] font-medium text-slate-400">Fast</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
                
                {characters.length > 2 && (
                  <p className="text-xs text-amber-600 bg-amber-50 p-2 rounded-md border border-amber-100">
                    Multi-speaker TTS supports the first 2 characters.
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
            <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">Output</h2>
            {isGenerating ? (
              <div className="flex flex-col items-center justify-center py-6 space-y-3">
                <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                <p className="text-sm text-slate-500 font-medium animate-pulse">Generating audio...</p>
              </div>
            ) : audioUrl ? (
              <div className="space-y-4">
                <audio src={audioUrl} controls className="w-full h-10" />
                <a
                  href={audioUrl}
                  download="dialogue.wav"
                  className="block w-full text-center bg-slate-800 text-white font-medium py-2 rounded-lg hover:bg-slate-900 transition-colors text-sm"
                >
                  Download WAV
                </a>
              </div>
            ) : (
              <div className="text-center py-6">
                <div className="inline-block p-3 bg-slate-50 rounded-full mb-3">
                  <svg className="w-6 h-6 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                  </svg>
                </div>
                <p className="text-sm text-slate-400 italic">No audio generated yet.</p>
              </div>
            )}

            {error && (
              <div className={`mt-4 p-3 border rounded-lg text-xs font-medium flex gap-2 items-start ${
                error.type === 'quota' 
                  ? 'bg-amber-50 border-amber-200 text-amber-700' 
                  : error.type === 'server'
                  ? 'bg-orange-50 border-orange-200 text-orange-700'
                  : 'bg-red-50 border-red-200 text-red-600'
              }`}>
                <svg className="w-4 h-4 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <div>
                  <p className="font-bold mb-0.5">{error.type === 'quota' ? 'Rate Limit Reached' : error.type === 'server' ? 'Server/Timeout Error' : 'Error'}</p>
                  <p className="leading-relaxed">{error.message}</p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Script Editor */}
        <section className="lg:col-span-2 space-y-4">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 h-full flex flex-col">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Conversation Script</h2>
              <div className="flex gap-2">
                <span className="text-[10px] bg-blue-50 text-blue-600 font-bold px-2 py-0.5 rounded uppercase">English</span>
                <span className="text-[10px] bg-slate-100 text-slate-500 font-bold px-2 py-0.5 rounded uppercase">High Fidelity</span>
              </div>
            </div>
            
            <textarea
              className="flex-grow w-full mono bg-slate-50 border-none focus:ring-0 p-4 rounded-xl text-slate-700 leading-relaxed resize-none min-h-[400px]"
              value={script}
              onChange={(e) => setScript(e.target.value)}
              placeholder="Format: Name: Dialogue..."
            />
            
            <div className="mt-6 flex items-center justify-between gap-4">
              <p className="text-xs text-slate-400 max-w-[60%]">
                Select from 10 distinct personalities. Use the "Preview" button to hear how each character sounds before generating the full script.
              </p>
              <button
                onClick={handleGenerate}
                disabled={isGenerating || characters.length < 2}
                className={`px-8 py-3 rounded-xl font-semibold shadow-lg transition-all flex items-center gap-2 ${
                  isGenerating || characters.length < 2
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
                    : 'bg-blue-600 text-white hover:bg-blue-700 active:scale-95'
                }`}
              >
                {isGenerating ? 'Processing...' : 'Generate Conversation'}
                {!isGenerating && (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                )}
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="mt-auto py-8 text-center text-slate-400 text-xs">
        Powered by Gemini 2.5 Multi-Speaker Text-to-Speech Engine
      </footer>
    </div>
  );
}
