import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send, Volume2, VolumeX } from 'lucide-react';
import { CROP_PROFILES } from '../../../shared/domainData';
import type { DigitalTwinState, LanguageCode } from '../../../shared/types';
import { SUPPORTED_LANGUAGES, TRANSLATIONS } from '../../i18n/translations';

export type VoiceCommandType =
  | 'start_irrigation'
  | 'stop_irrigation'
  | 'rainy'
  | 'summer'
  | 'winter'
  | 'night'
  | 'day';

interface VoiceFarmAssistantProps {
  state: DigitalTwinState;
  onCommandAction: (cmd: VoiceCommandType) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal?: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function buildStatusSpeech(state: DigitalTwinState): string {
  const crop = CROP_PROFILES[state.selectedCrop];
  const tankL = state.water.tankVolumeL.toFixed(1);
  const tankPct = state.water.tankPercentage;
  const soilPct = state.soil.moisturePct.toFixed(1);
  const totalProduced = (
    state.water.waterCollectedTodayL +
    state.water.rainwaterCollectedTodayL +
    state.water.fieldRecoveryTodayL
  ).toFixed(1);
  const usedL = state.water.irrigationConsumedTodayL.toFixed(1);
  const pumpOn = state.irrigation.pumpConfirmed;

  switch (state.language) {
    case 'te':
      return `${crop.nameTe} పొలం నివేదిక. ట్యాంక్‌లో ${tankL} లీటర్ల నీరు ఉంది (${tankPct} శాతం). నేల తేమ ${soilPct} శాతం. ఈ రోజు ${totalProduced} లీటర్లు సేకరించబడింది మరియు ${usedL} లీటర్లు వాడబడింది. పంపు ప్రస్తుతం ${pumpOn ? 'నడుస్తోంది' : 'ఆపివేయబడింది'}.`;
    case 'hi':
      return `${crop.name} खेत की रिपोर्ट। टैंक में ${tankL} लीटर पानी है, जो ${tankPct} प्रतिशत है। मिट्टी में नमी ${soilPct} प्रतिशत है। आज ${totalProduced} लीटर पानी जमा हुआ और ${usedL} लीटर सिंचाई में उपयोग हुआ। पंप अभी ${pumpOn ? 'चालू है' : 'बंद है'}।`;
    case 'ta':
      return `${crop.name} பண்ணை அறிக்கை. தொட்டியில் ${tankL} லிட்டர் நீர் உள்ளது (${tankPct} சதவீதம்). மண் ஈரப்பதம் ${soilPct} சதவீதம். இன்று ${totalProduced} லிட்டர் நீர் சேகரிக்கப்பட்டு ${usedL} லிட்டர் பயன்படுத்தப்பட்டது. பம்ப் தற்போது ${pumpOn ? 'இயங்குகிறது' : 'நிறுத்தப்பட்டுள்ளது'}.`;
    case 'kn':
      return `${crop.name} ಹೊಲದ ವರದಿ. ಟ್ಯಾಂಕ್‌ನಲ್ಲಿ ${tankL} ಲೀಟರ್ ನೀರಿದೆ (${tankPct} ಶೇಕಡಾ). ಮಣ್ಣಿನ ತೇವಾಂಶ ${soilPct} ಶೇಕಡಾ. ಇಂದು ${totalProduced} ಲೀಟರ್ ನೀರು ಸಂಗ್ರಹವಾಗಿದ್ದು ${usedL} ಲೀಟರ್ ಬಳಸಲಾಗಿದೆ. ಪಂಪ್ ಪ್ರಸ್ತುತ ${pumpOn ? 'ಚಾಲನೆಯಲ್ಲಿದೆ' : 'ನಿಲ್ಲಿಸಲಾಗಿದೆ'}.`;
    case 'en':
    default:
      return `Farm report for ${crop.name}. Clean water tank has ${tankL} litres, or ${tankPct} percent. Soil moisture is ${soilPct} percent. Today ${totalProduced} litres were produced and ${usedL} litres were irrigated. Pump is currently ${pumpOn ? 'running' : 'on standby'}.`;
  }
}

function getCommandAckText(cmd: VoiceCommandType, lang: LanguageCode): string {
  const acks: Record<LanguageCode, Record<VoiceCommandType, string>> = {
    en: {
      start_irrigation: 'Starting irrigation pump.',
      stop_irrigation: 'Stopping irrigation pump.',
      rainy: 'Switching to rainy monsoon season.',
      winter: 'Switching to winter season.',
      summer: 'Switching to hot summer season.',
      night: 'Switching 3D twin to night mode.',
      day: 'Switching 3D twin to day mode.',
    },
    te: {
      start_irrigation: 'నీటిపారుదల పంపు ప్రారంభిస్తున్నాము.',
      stop_irrigation: 'నీటిపారుదల పంపు ఆపుతున్నాము.',
      rainy: 'వర్షాకాలం వాతావరణం సెట్ చేయబడింది.',
      winter: 'శీతాకాలం వాతావరణం సెట్ చేయబడింది.',
      summer: 'వేసవికాలం వాతావరణం సెట్ చేయబడింది.',
      night: 'రాత్రి మోడ్ ఆన్ చేయబడింది.',
      day: 'పగటి మోడ్ ఆన్ చేయబడింది.',
    },
    hi: {
      start_irrigation: 'सिंचाई पंप चालू किया जा रहा है।',
      stop_irrigation: 'सिंचाई पंप रोका जा रहा है।',
      rainy: 'बरसात का मौसम सक्रिय किया गया।',
      winter: 'सर्दी का मौसम सक्रिय किया गया।',
      summer: 'गर्मी का मौसम सक्रिय किया गया।',
      night: 'रात मोड सक्रिय किया गया।',
      day: 'दिन मोड सक्रिय किया गया।',
    },
    ta: {
      start_irrigation: 'நீர்ப்பாசன பம்ப் தொடங்கப்படுகிறது.',
      stop_irrigation: 'நீர்ப்பாசன பம்ப் நிறுத்தப்படுகிறது.',
      rainy: 'மழைக்கால வானிலை இயக்கப்பட்டது.',
      winter: 'குளிர்கால வானிலை இயக்கப்பட்டது.',
      summer: 'கோடைகால வானிலை இயக்கப்பட்டது.',
      night: 'இரவு நிலை இயக்கப்பட்டது.',
      day: 'பகல் நிலை இயக்கப்பட்டது.',
    },
    kn: {
      start_irrigation: 'ನೀರಾವರಿ ಪಂಪ್ ಪ್ರಾರಂಭಿಸಲಾಗುತ್ತಿದೆ.',
      stop_irrigation: 'ನೀರಾವರಿ ಪಂಪ್ ನಿಲ್ಲಿಸಲಾಗುತ್ತಿದೆ.',
      rainy: 'ಮಳೆಗಾಲ ಹವಾಮಾನ ಸಕ್ರಿಯಗೊಂಡಿದೆ.',
      winter: 'ಚಳಿಗಾಲ ಹವಾಮಾನ ಸಕ್ರಿಯಗೊಂಡಿದೆ.',
      summer: 'ಬೇಸಿಗೆ ಹವಾಮಾನ ಸಕ್ರಿಯಗೊಂಡಿದೆ.',
      night: 'ರಾತ್ರಿ ಮೋಡ್ ಸಕ್ರಿಯಗೊಂಡಿದೆ.',
      day: 'ಹಗಲು ಮೋಡ್ ಸಕ್ರಿಯಗೊಂಡಿದೆ.',
    },
  };
  return acks[lang][cmd];
}

function parseVoiceTranscript(raw: string): VoiceCommandType | 'speak_status' | null {
  const txt = raw.toLowerCase().trim();
  if (!txt) return null;

  if (
    /\b(status|report|level|tank|moisture|how much)\b/.test(txt) ||
    txt.includes('స్థితి') ||
    txt.includes('నివేదిక') ||
    txt.includes('स्थिति') ||
    txt.includes('रिपोर्ट') ||
    txt.includes('நிலை') ||
    txt.includes('ಅಂಶ') ||
    txt.includes('ವರದಿ') ||
    txt.includes('ಸ್ಥಿತಿ')
  ) {
    return 'speak_status';
  }

  if (
    /\b(stop|off|halt|close|band|bandh|aapu|nillu|rok)\b/.test(txt) ||
    txt.includes('ఆప') ||
    txt.includes('బంద్') ||
    txt.includes('रोक') ||
    txt.includes('बंद') ||
    txt.includes('நிறுத்') ||
    txt.includes('ನಿಲ್ಲಿಸ')
  ) {
    return 'stop_irrigation';
  }

  if (
    /\b(start|on|begin|open|irrigate|water|pump|chalu|modhalu)\b/.test(txt) ||
    txt.includes('ప్రారంభ') ||
    txt.includes('పంపు ఆన్') ||
    txt.includes('నీరు') ||
    txt.includes('शुरू') ||
    txt.includes('चालू') ||
    txt.includes('सिंचाई') ||
    txt.includes('தொடங்') ||
    txt.includes('ஆன்') ||
    txt.includes('ಪ್ರಾರಂಭ') ||
    txt.includes('ಚಾಲನೆ')
  ) {
    return 'start_irrigation';
  }

  if (
    /\b(rain|rainy|monsoon|kharif|barish|varsham|mazhai|male)\b/.test(txt) ||
    txt.includes('వర్ష') ||
    txt.includes('बरसात') ||
    txt.includes('बारिश') ||
    txt.includes('மழை') ||
    txt.includes('ಮಳೆ')
  ) {
    return 'rainy';
  }

  if (
    /\b(winter|cold|cool|rabi|sardi|chali|kulir)\b/.test(txt) ||
    txt.includes('శీత') ||
    txt.includes('చలి') ||
    txt.includes('सर्दी') ||
    txt.includes('ठंड') ||
    txt.includes('குளிர்') ||
    txt.includes('ಚಳಿ')
  ) {
    return 'winter';
  }

  if (
    /\b(summer|hot|heat|zaid|garmi|vesavi|kodai|besige)\b/.test(txt) ||
    txt.includes('వేసవి') ||
    txt.includes('ఎండ') ||
    txt.includes('गर्मी') ||
    txt.includes('கோடை') ||
    txt.includes('ಬೇಸಿಗೆ')
  ) {
    return 'summer';
  }

  if (
    /\b(night|dark|evening|raat|ratri|iravu)\b/.test(txt) ||
    txt.includes('రాత్రి') ||
    txt.includes('रात') ||
    txt.includes('இரவு') ||
    txt.includes('ರಾತ್ರಿ')
  ) {
    return 'night';
  }

  if (
    /\b(day|morning|sunlight|pagalu|din|pakal|hagalu)\b/.test(txt) ||
    txt.includes('పగలు') ||
    txt.includes('పగటి') ||
    txt.includes('दिन') ||
    txt.includes('பகல்') ||
    txt.includes('ಹಗಲು')
  ) {
    return 'day';
  }

  return null;
}

export const VoiceFarmAssistant: React.FC<VoiceFarmAssistantProps> = ({
  state,
  onCommandAction,
}) => {
  const t = TRANSLATIONS[state.language];
  const langMeta =
    SUPPORTED_LANGUAGES.find((l) => l.code === state.language) || SUPPORTED_LANGUAGES[0];

  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [manualCommand, setManualCommand] = useState('');
  const [spokenMsg, setSpokenMsg] = useState<string | null>(null);

  const recRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const executedThisTurnRef = useRef(false);

  useEffect(() => {
    return () => {
      try {
        recRef.current?.abort();
      } catch {
        // ignore cleanup error
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const speakText = (msgText: string) => {
    setSpokenMsg(msgText);
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }

    const synth = window.speechSynthesis;
    synth.cancel();
    if (synth.paused) {
      synth.resume();
    }

    const utter = new SpeechSynthesisUtterance(msgText);
    utter.lang = langMeta.speechLocale;
    utter.rate = 0.95;

    const voices = synth.getVoices();
    const prefix = langMeta.code.toLowerCase();
    const matchedVoice =
      voices.find((v) => v.lang.toLowerCase() === langMeta.speechLocale.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ||
      voices.find((v) => v.lang.toLowerCase().includes('in'));
    if (matchedVoice) {
      utter.voice = matchedVoice;
    }

    utter.onstart = () => setSpeaking(true);
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);

    setTimeout(() => {
      try {
        synth.speak(utter);
      } catch {
        setSpeaking(false);
      }
    }, 30);
  };

  const speakStatus = () => {
    if (speaking && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    speakText(buildStatusSpeech(state));
  };

  const executeParsedTranscript = (rawText: string, fromMic = false) => {
    const parsed = parseVoiceTranscript(rawText);
    if (parsed === 'speak_status') {
      speakStatus();
      return true;
    }
    if (parsed) {
      onCommandAction(parsed);
      const ack = getCommandAckText(parsed, state.language);
      speakText(`${fromMic ? `Heard "${rawText}". ` : ''}${ack}`);
      return true;
    }
    return false;
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = manualCommand.trim();
    if (!txt) return;
    const matched = executeParsedTranscript(txt, false);
    if (!matched) {
      setSpokenMsg(
        `No matching action for "${txt}". Try "start pump", "stop pump", "rainy", "summer", "winter", "night", "day", or "status".`
      );
    } else {
      setManualCommand('');
    }
  };

  const handleListen = () => {
    if (listening) {
      try {
        recRef.current?.stop();
      } catch {
        // ignore stop failure
      }
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };

    const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecognitionCtor) {
      setSpokenMsg(
        'Browser voice microphone API is unsupported in this browser. Type a command below or tap any quick command button.'
      );
      return;
    }

    try {
      recRef.current?.abort();
    } catch {
      // ignore
    }

    const rec = new RecognitionCtor();
    rec.lang = langMeta.speechLocale;
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 3;
    executedThisTurnRef.current = false;
    recRef.current = rec;

    setInterimText('');
    setListening(true);
    setSpokenMsg(`${t.voice.listening} (${langMeta.nativeLabel})`);

    rec.onresult = (ev) => {
      const candidates: string[] = [];
      for (let i = 0; i < ev.results.length; i++) {
        const res = ev.results[i];
        for (let j = 0; j < res.length; j++) {
          if (res[j]?.transcript) {
            candidates.push(res[j].transcript);
          }
        }
      }
      const primary = candidates[0] || '';
      setInterimText(primary);

      const isFinal = Boolean(ev.results[ev.results.length - 1]?.isFinal);
      if (executedThisTurnRef.current) return;

      for (const cand of candidates) {
        if (executeParsedTranscript(cand, true)) {
          executedThisTurnRef.current = true;
          setListening(false);
          try {
            rec.stop();
          } catch {
            // ignore
          }
          return;
        }
      }

      if (isFinal && primary) {
        setSpokenMsg(
          `Heard "${primary}". Try saying "start pump", "stop pump", "rainy season", "winter", "summer", "night", or "status".`
        );
      }
    };

    rec.onerror = (ev) => {
      setListening(false);
      const errCode = ev.error || 'unknown';
      if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
        setSpokenMsg(
          'Microphone permission is blocked in this browser/iframe. Allow microphone access or type/tap a command below.'
        );
      } else if (errCode === 'no-speech') {
        setSpokenMsg('No speech detected. Tap Voice Command and speak clearly, or type below.');
      } else if (errCode === 'network') {
        setSpokenMsg('Speech service network error. Use the typed command box or quick buttons below.');
      } else {
        setSpokenMsg(`Voice capture ended (${errCode}). You can also type or tap commands below.`);
      }
    };

    rec.onend = () => {
      setListening(false);
    };

    try {
      rec.start();
    } catch {
      setListening(false);
      setSpokenMsg('Unable to start microphone right now. Use the command input or buttons below.');
    }
  };

  return (
    <div className="bg-stone-50 dark:bg-slate-800/60 border border-stone-200 dark:border-slate-700 rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-semibold text-stone-800 dark:text-slate-100">
          {t.voice.title} ({langMeta.nativeLabel})
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={speakStatus}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-medium whitespace-nowrap shrink-0"
          >
            {speaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span>{t.voice.speakStatus}</span>
          </button>
          <button
            type="button"
            onClick={handleListen}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 ${
              listening
                ? 'bg-red-700 text-white border-red-700'
                : 'bg-white dark:bg-slate-800 text-stone-700 dark:text-slate-200 border-stone-200 dark:border-slate-700 hover:bg-stone-100 dark:hover:bg-slate-700'
            }`}
          >
            {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            <span>{listening ? t.voice.listening : t.voice.voiceCommand}</span>
          </button>
        </div>
      </div>

      {/* Inline Type-or-Speak Command Bar (always works across browsers/iframes) */}
      <form onSubmit={handleManualSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={manualCommand}
          onChange={(e) => setManualCommand(e.target.value)}
          placeholder={t.voice.inputPlaceholder}
          className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 text-xs text-stone-800 dark:text-slate-100 placeholder:text-stone-400 focus:outline-none focus:border-emerald-700"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-800 dark:bg-slate-700 hover:bg-stone-900 text-white text-xs font-medium whitespace-nowrap shrink-0"
        >
          <Send className="w-3 h-3" />
          <span>{t.voice.runCommand}</span>
        </button>
      </form>

      {/* Interactive Quick Voice/Action Shortcuts */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'start_irrigation', label: t.voice.chips.start_irrigation },
            { id: 'stop_irrigation', label: t.voice.chips.stop_irrigation },
            { id: 'rainy', label: t.voice.chips.rainy },
            { id: 'winter', label: t.voice.chips.winter },
            { id: 'summer', label: t.voice.chips.summer },
            { id: 'night', label: t.voice.chips.night },
            { id: 'day', label: t.voice.chips.day },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              onCommandAction(item.id);
              speakText(getCommandAckText(item.id, state.language));
            }}
            className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 text-[11px] font-medium text-stone-700 dark:text-slate-200 hover:border-emerald-700 whitespace-nowrap"
          >
            “{item.label}”
          </button>
        ))}
      </div>

      {(interimText || spokenMsg) && (
        <p className="text-xs text-stone-600 dark:text-slate-300 leading-relaxed pt-1 border-t border-stone-200 dark:border-slate-700">
          {listening && interimText ? `${t.voice.listening} "${interimText}"` : spokenMsg}
        </p>
      )}
    </div>
  );
};
