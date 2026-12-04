import type { LanguageCode, NavigationSection } from '../../shared/types';

export interface LanguageOption {
  code: LanguageCode;
  label: string;
  nativeLabel: string;
  speechLocale: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'English', nativeLabel: 'English', speechLocale: 'en-IN' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు', speechLocale: 'te-IN' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', speechLocale: 'hi-IN' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்', speechLocale: 'ta-IN' },
  { code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ', speechLocale: 'kn-IN' },
];

export interface TranslationBundle {
  appName: string;
  modeFarmer: string;
  modeExpert: string;
  guidedDemo: string;
  logout: string;
  nav: Record<NavigationSection, string>;
  farmerTerms: {
    airMoisture: string;
    waterInSoil: string;
    waterFromAir: string;
    solarPower: string;
    batteryLevel: string;
    waterNeeded: string;
    waterPerHour: string;
    soilRetention: string;
    tankAvailable: string;
    pumpStatus: string;
    environmentNow: string;
    nextAction: string;
  };
  actions: {
    startIrrigation: string;
    stopIrrigation: string;
    enableAuto: string;
    setSchedule: string;
    applyScenario: string;
    resetConditions: string;
    uploadSoilPhoto: string;
    exportCsv: string;
    open3dTwin: string;
  };
  status: {
    good: string;
    attention: string;
    warning: string;
    critical: string;
    offline: string;
  };
  voice: {
    title: string;
    speakStatus: string;
    voiceCommand: string;
    listening: string;
    inputPlaceholder: string;
    runCommand: string;
    chips: {
      start_irrigation: string;
      stop_irrigation: string;
      rainy: string;
      winter: string;
      summer: string;
      night: string;
      day: string;
    };
  };
  login: {
    heading: string;
    subheading: string;
    otpTab: string;
    passwordTab: string;
    mobileLabel: string;
    nameLabel: string;
    villageLabel: string;
    otpLabel: string;
    passwordLabel: string;
    sendOtp: string;
    verifyLogin: string;
    signIn: string;
    createAccount: string;
    switchToRegister: string;
    switchToSignIn: string;
  };
}

export const TRANSLATIONS: Record<LanguageCode, TranslationBundle> = {
  en: {
    appName: 'AgriDew Twin',
    modeFarmer: 'Farmer Mode',
    modeExpert: 'Expert Mode',
    guidedDemo: 'Guided Demo',
    logout: 'Logout',
    nav: {
      dashboard: 'Overview Dashboard',
      my_farm: 'My Farm',
      digital_twin: '3D Digital Twin',
      environment: 'Environment Simulator',
      soil_ai: 'AI Soil Intelligence',
      irrigation: 'Smart Irrigation',
      crops: 'Crop Recommendations',
      water_energy: 'Water & Energy',
      analytics: 'Analytics & Reports',
      hardware_settings: 'Hardware & Settings',
    },
    farmerTerms: {
      airMoisture: 'Air moisture',
      waterInSoil: 'Water in soil',
      waterFromAir: 'Water collected from air',
      solarPower: 'Solar power generated',
      batteryLevel: 'Battery level',
      waterNeeded: 'Water needed by crops',
      waterPerHour: 'Water collected per hour',
      soilRetention: 'How much water soil holds',
      tankAvailable: 'Water available in tank',
      pumpStatus: 'Irrigation pump',
      environmentNow: 'Current weather & field conditions',
      nextAction: 'Recommended next step',
    },
    actions: {
      startIrrigation: 'Start Irrigation',
      stopIrrigation: 'Stop Irrigation',
      enableAuto: 'Enable Automatic Mode',
      setSchedule: 'Save Schedule',
      applyScenario: 'Apply Scenario',
      resetConditions: 'Reset Conditions',
      uploadSoilPhoto: 'Upload Soil Photo',
      exportCsv: 'Download CSV Report',
      open3dTwin: 'Open 3D Twin',
    },
    status: {
      good: 'Good',
      attention: 'Needs Attention',
      warning: 'Warning',
      critical: 'Critical',
      offline: 'Offline',
    },
    voice: {
      title: 'Voice Assistant & Hands-Free Controls',
      speakStatus: 'Speak Farm Status',
      voiceCommand: 'Voice Command',
      listening: 'Listening...',
      inputPlaceholder: 'Type or speak a command (e.g. "start pump", "rainy season", "status")',
      runCommand: 'Run',
      chips: {
        start_irrigation: 'Start Pump',
        stop_irrigation: 'Stop Pump',
        rainy: 'Rainy Season',
        winter: 'Winter Season',
        summer: 'Summer Season',
        night: 'Night Mode',
        day: 'Day Mode',
      },
    },
    login: {
      heading: 'Farmer Portal Sign In',
      subheading: 'Solar Atmospheric Water Harvesting & Smart Irrigation Digital Twin',
      otpTab: 'Mobile + OTP',
      passwordTab: 'Mobile + Password',
      mobileLabel: 'Mobile Number (10 digits)',
      nameLabel: 'Farmer Name',
      villageLabel: 'Village / Farm Location (optional)',
      otpLabel: '6-Digit Verification OTP',
      passwordLabel: 'Password',
      sendOtp: 'Send OTP',
      verifyLogin: 'Verify OTP & Enter Farm',
      signIn: 'Sign In',
      createAccount: 'Register & Enter Farm',
      switchToRegister: 'New farmer? Create account',
      switchToSignIn: 'Already registered? Sign in',
    },
  },
  te: {
    appName: 'అగ్రిడ్యూ ట్విన్',
    modeFarmer: 'రైతు మోడ్',
    modeExpert: 'నిపుణుల మోడ్',
    guidedDemo: 'మార్గదర్శక డెమో',
    logout: 'లాగ్ అవుట్',
    nav: {
      dashboard: 'ప్రధాన డాష్‌బోర్డ్',
      my_farm: 'నా పొలం',
      digital_twin: '3D డిజిటల్ ట్విన్',
      environment: 'వాతావరణ సిమ్యులేటర్',
      soil_ai: 'AI నేల విశ్లేషణ',
      irrigation: 'స్మార్ట్ నీటిపారుదల',
      crops: 'పంటల సూచనలు',
      water_energy: 'నీరు & సౌర శక్తి',
      analytics: 'నివేదికలు & చార్ట్‌లు',
      hardware_settings: 'హార్డ్‌వేర్ & సెట్టింగ్స్',
    },
    farmerTerms: {
      airMoisture: 'గాలిలో తేమ',
      waterInSoil: 'నేలలో నీటి శాతం',
      waterFromAir: 'గాలి నుండి సేకరించిన నీరు',
      solarPower: 'సౌర విద్యుత్ ఉత్పత్తి',
      batteryLevel: 'బ్యాటరీ స్థాయి',
      waterNeeded: 'పంటలకు కావాల్సిన నీరు',
      waterPerHour: 'గంటకు సేకరించే నీరు',
      soilRetention: 'నేల నీటిని నిల్వ చేసే శక్తి',
      tankAvailable: 'ట్యాంక్‌లో అందుబాటులో ఉన్న నీరు',
      pumpStatus: 'నీటి పంపు స్థితి',
      environmentNow: 'ప్రస్తుత వాతావరణ పరిస్థితులు',
      nextAction: 'తదుపరి సూచించిన చర్య',
    },
    actions: {
      startIrrigation: 'నీటిపారుదల ప్రారంభించండి',
      stopIrrigation: 'నీటిపారుదల ఆపండి',
      enableAuto: 'ఆటోమేటిక్ మోడ్ ఆన్ చేయండి',
      setSchedule: 'షెడ్యూల్ సేవ్ చేయండి',
      applyScenario: 'పరిస్థితిని వర్తింపజేయండి',
      resetConditions: 'సాధారణ స్థితికి రీసెట్',
      uploadSoilPhoto: 'నేల ఫోటో అప్‌లోడ్ చేయండి',
      exportCsv: 'CSV నివేదిక డౌన్‌లోడ్',
      open3dTwin: '3D ట్విన్ చూడండి',
    },
    status: {
      good: 'మంచి స్థితి',
      attention: 'గమనించాలి',
      warning: 'హెచ్చరిక',
      critical: 'అత్యవసరం',
      offline: 'ఆఫ్‌లైన్',
    },
    voice: {
      title: 'వాయిస్ అసిస్టెంట్ & చేతులు లేకుండా నియంత్రణ',
      speakStatus: 'పొలం స్థితి వినిపించండి',
      voiceCommand: 'వాయిస్ ఆదేశం',
      listening: 'వింటోంది...',
      inputPlaceholder: 'ఆదేశాన్ని టైప్ చేయండి లేదా చెప్పండి (ఉదా. "start pump", "వర్షం")',
      runCommand: 'అమలు చేయి',
      chips: {
        start_irrigation: 'పంపు ఆన్',
        stop_irrigation: 'పంపు ఆఫ్',
        rainy: 'వర్షాకాలం',
        winter: 'శీతాకాలం',
        summer: 'వేసవికాలం',
        night: 'రాత్రి మోడ్',
        day: 'పగటి మోడ్',
      },
    },
    login: {
      heading: 'రైతు పోర్టల్ లాగిన్',
      subheading: 'సౌర గాలి-నీటి సేకరణ & స్మార్ట్ నీటిపారుదల డిజిటల్ ట్విన్',
      otpTab: 'మొబైల్ + OTP',
      passwordTab: 'మొబైల్ + పాస్‌వర్డ్',
      mobileLabel: 'మొబైల్ నంబర్ (10 అంకెలు)',
      nameLabel: 'రైతు పేరు',
      villageLabel: 'గ్రామం / పొలం ప్రాంతం (ఐచ్ఛికం)',
      otpLabel: '6-అంకెల OTP',
      passwordLabel: 'పాస్‌వర్డ్',
      sendOtp: 'OTP పంపండి',
      verifyLogin: 'OTP నిర్ధారించి లాగిన్ చేయండి',
      signIn: 'లాగిన్',
      createAccount: 'ఖాతా తెరవండి',
      switchToRegister: 'కొత్త రైతు? ఖాతా సృష్టించండి',
      switchToSignIn: 'ఇప్పటికే ఖాతా ఉందా? లాగిన్ చేయండి',
    },
  },
  hi: {
    appName: 'एग्रीड्यू ट्विन',
    modeFarmer: 'किसान मोड',
    modeExpert: 'विशेषज्ञ मोड',
    guidedDemo: 'निर्देशित डेमो',
    logout: 'लॉग आउट',
    nav: {
      dashboard: 'मुख्य डैशबोर्ड',
      my_farm: 'मेरा खेत',
      digital_twin: '3D डिजिटल ट्विन',
      environment: 'मौसम सिम्युलेटर',
      soil_ai: 'AI मिट्टी विश्लेषण',
      irrigation: 'स्मार्ट सिंचाई',
      crops: 'फसल सुझाव',
      water_energy: 'पानी और सौर ऊर्जा',
      analytics: 'रिपोर्ट और चार्ट',
      hardware_settings: 'हार्डवेयर और सेटिंग्स',
    },
    farmerTerms: {
      airMoisture: 'हवा में नमी',
      waterInSoil: 'मिट्टी में नमी',
      waterFromAir: 'हवा से जमा पानी',
      solarPower: 'सौर ऊर्जा उत्पादन',
      batteryLevel: 'बैटरी स्तर',
      waterNeeded: 'फसल को आवश्यक पानी',
      waterPerHour: 'प्रति घंटे जमा पानी',
      soilRetention: 'मिट्टी की जल धारण क्षमता',
      tankAvailable: 'टैंक में उपलब्ध पानी',
      pumpStatus: 'सिंचाई पंप',
      environmentNow: 'वर्तमान मौसम और खेत की स्थिति',
      nextAction: 'सुझाया गया अगला कदम',
    },
    actions: {
      startIrrigation: 'सिंचाई शुरू करें',
      stopIrrigation: 'सिंचाई रोकें',
      enableAuto: 'ऑटो मोड चालू करें',
      setSchedule: 'शेड्यूल सहेजें',
      applyScenario: 'स्थिति लागू करें',
      resetConditions: 'रीसेट करें',
      uploadSoilPhoto: 'मिट्टी की फोटो अपलोड करें',
      exportCsv: 'CSV रिपोर्ट डाउनलोड करें',
      open3dTwin: '3D ट्विन खोलें',
    },
    status: {
      good: 'अच्छा',
      attention: 'ध्यान दें',
      warning: 'चेतावनी',
      critical: 'गंभीर',
      offline: 'ऑफ़लाइन',
    },
    voice: {
      title: 'वॉयस असिस्टेंट और हैंड्स-फ्री कंट्रोल',
      speakStatus: 'खेत की स्थिति सुनें',
      voiceCommand: 'बोलकर आदेश दें',
      listening: 'सुन रहा है...',
      inputPlaceholder: 'आदेश टाइप करें या बोलें (जैसे "पंप चालू", "बारिश", "status")',
      runCommand: 'चलाएं',
      chips: {
        start_irrigation: 'पंप चालू',
        stop_irrigation: 'पंप बंद',
        rainy: 'बरसात मौसम',
        winter: 'सर्दी मौसम',
        summer: 'गर्मी मौसम',
        night: 'रात मोड',
        day: 'दिन मोड',
      },
    },
    login: {
      heading: 'किसान पोर्टल लॉगिन',
      subheading: 'सौर वायुमंडलीय जल संचयन एवं स्मार्ट सिंचाई डिजिटल ट्विन',
      otpTab: 'मोबाइल + OTP',
      passwordTab: 'मोबाइल + पासवर्ड',
      mobileLabel: 'मोबाइल नंबर (10 अंक)',
      nameLabel: 'किसान का नाम',
      villageLabel: 'गाँव / क्षेत्र (वैकल्पिक)',
      otpLabel: '6-अंकीय OTP',
      passwordLabel: 'पासवर्ड',
      sendOtp: 'OTP भेजें',
      verifyLogin: 'OTP सत्यापित कर प्रवेश करें',
      signIn: 'लॉगिन करें',
      createAccount: 'खाता बनाएं और प्रवेश करें',
      switchToRegister: 'नए किसान? नया खाता बनाएं',
      switchToSignIn: 'पहले से खाता है? लॉगिन करें',
    },
  },
  ta: {
    appName: 'அக்ரிட்யூ ட்வின்',
    modeFarmer: 'விவசாயி நிலை',
    modeExpert: 'நிபுணர் நிலை',
    guidedDemo: 'வழிகாட்டி டெமோ',
    logout: 'வெளியேறு',
    nav: {
      dashboard: 'முகப்பு பலகை',
      my_farm: 'என் பண்ணை',
      digital_twin: '3D டிஜிட்டல் ட்வின்',
      environment: 'வானிலை சிமுலேட்டர்',
      soil_ai: 'AI மண் பகுப்பாய்வு',
      irrigation: 'ஸ்மார்ட் நீர்ப்பாசனம்',
      crops: 'பயிர் பரிந்துரைகள்',
      water_energy: 'நீர் & சூரிய சக்தி',
      analytics: 'அறிக்கைகள்',
      hardware_settings: 'வன்பொருள் & அமைப்புகள்',
    },
    farmerTerms: {
      airMoisture: 'காற்று ஈரப்பதம்',
      waterInSoil: 'மண் ஈரப்பதம்',
      waterFromAir: 'காற்றில் இருந்து சேகரித்த நீர்',
      solarPower: 'சூரிய மின் உற்பத்தி',
      batteryLevel: 'பேட்டரி அளவு',
      waterNeeded: 'பயிருக்குத் தேவையான நீர்',
      waterPerHour: 'மணிக்கு சேகரிக்கும் நீர்',
      soilRetention: 'மண் நீர் பிடிப்பு திறன்',
      tankAvailable: 'தொட்டியில் உள்ள நீர்',
      pumpStatus: 'நீர்ப்பாசன பம்ப்',
      environmentNow: 'தற்போதைய வானிலை நிலை',
      nextAction: 'அடுத்த பரிந்துரை',
    },
    actions: {
      startIrrigation: 'நீர்ப்பாசனம் தொடங்கு',
      stopIrrigation: 'நீர்ப்பாசனம் நிறுத்து',
      enableAuto: 'தானியங்கி நிலை',
      setSchedule: 'அட்டவணை சேமி',
      applyScenario: 'நிலை பயன்படுத்து',
      resetConditions: 'மீட்டமை',
      uploadSoilPhoto: 'மண் படம் பதிவேற்று',
      exportCsv: 'CSV அறிக்கை பதிவிறக்கு',
      open3dTwin: '3D ட்வின் திற',
    },
    status: {
      good: 'நல்ல நிலை',
      attention: 'கவனம் தேவை',
      warning: 'எச்சரிக்கை',
      critical: 'அவசரம்',
      offline: 'ஆஃப்லைன்',
    },
    voice: {
      title: 'குரல் உதவியாளர் & கட்டுப்பாடு',
      speakStatus: 'பண்ணை நிலை கேளுங்கள்',
      voiceCommand: 'குரல் கட்டளை',
      listening: 'கேட்கிறது...',
      inputPlaceholder: 'கட்டளையைத் தட்டச்சு செய்யவும் அல்லது பேசவும்',
      runCommand: 'இயக்கு',
      chips: {
        start_irrigation: 'பம்ப் ஆன்',
        stop_irrigation: 'பம்ப் ஆஃப்',
        rainy: 'மழைக்காலம்',
        winter: 'குளிர்காலம்',
        summer: 'கோடைக்காலம்',
        night: 'இரவு நிலை',
        day: 'பகல் நிலை',
      },
    },
    login: {
      heading: 'விவசாயி உள்நுழைவு',
      subheading: 'சூரிய காற்று-நீர் சேகரிப்பு & ஸ்மார்ட் நீர்ப்பாசன டிஜிட்டல் ட்வின்',
      otpTab: 'மொபைல் + OTP',
      passwordTab: 'மொபைல் + கடவுச்சொல்',
      mobileLabel: 'மொபைல் எண் (10 இலக்கம்)',
      nameLabel: 'விவசாயி பெயர்',
      villageLabel: 'கிராமம் / இடம் (விருப்பம்)',
      otpLabel: '6-இலக்க OTP',
      passwordLabel: 'கடவுச்சொல்',
      sendOtp: 'OTP அனுப்பு',
      verifyLogin: 'OTP சரிபார்த்து உள்நுழைக',
      signIn: 'உள்நுழைக',
      createAccount: 'கணக்கு தொடங்கு',
      switchToRegister: 'புதிய விவசாயியா? கணக்கு உருவாக்கு',
      switchToSignIn: 'ஏற்கனவே கணக்கு உள்ளதா? உள்நுழைக',
    },
  },
  kn: {
    appName: 'ಅಗ್ರಿಡ್ಯೂ ಟ್ವಿನ್',
    modeFarmer: 'ರೈತ ಮೋಡ್',
    modeExpert: 'ತಜ್ಞ ಮೋಡ್',
    guidedDemo: 'ಮಾರ್ಗದರ್ಶಿ ಡೆಮೊ',
    logout: 'ಲಾಗ್ ಔಟ್',
    nav: {
      dashboard: 'ಮುಖ್ಯ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
      my_farm: 'ನನ್ನ ಹೊಲ',
      digital_twin: '3D ಡಿಜಿಟಲ್ ಟ್ವಿನ್',
      environment: 'ಹವಾಮಾನ ಸಿಮ್ಯುಲೇಟರ್',
      soil_ai: 'AI ಮಣ್ಣಿನ ವಿಶ್ಲೇಷಣೆ',
      irrigation: 'ಸ್ಮಾರ್ಟ್ ನೀರಾವರಿ',
      crops: 'ಬೆಳೆ ಶಿಫಾರಸುಗಳು',
      water_energy: 'ನೀರು ಮತ್ತು ಸೌರಶಕ್ತಿ',
      analytics: 'ವರದಿಗಳು ಮತ್ತು ಚಾರ್ಟ್‌ಗಳು',
      hardware_settings: 'ಹಾರ್ಡ್‌ವೇರ್ ಮತ್ತು ಸೆಟ್ಟಿಂಗ್ಸ್',
    },
    farmerTerms: {
      airMoisture: 'ಗಾಳಿಯಲ್ಲಿ ತೇವಾಂಶ',
      waterInSoil: 'ಮಣ್ಣಿನ ತೇವಾಂಶ',
      waterFromAir: 'ಗಾಳಿಯಿಂದ ಸಂಗ್ರಹಿಸಿದ ನೀರು',
      solarPower: 'ಸೌರ ವಿದ್ಯುತ್ ಉತ್ಪಾದನೆ',
      batteryLevel: 'ಬ್ಯಾಟರಿ ಮಟ್ಟ',
      waterNeeded: 'ಬೆಳೆಗೆ ಬೇಕಾದ ನೀರು',
      waterPerHour: 'ಗಂಟೆಗೆ ಸಂಗ್ರಹವಾಗುವ ನೀರು',
      soilRetention: 'ಮಣ್ಣಿನ ನೀರು ಹಿಡಿದಿಡುವ ಶಕ್ತಿ',
      tankAvailable: 'ಟ್ಯಾಂಕ್‌ನಲ್ಲಿರುವ ನೀರು',
      pumpStatus: 'ನೀರಾವರಿ ಪಂಪ್',
      environmentNow: 'ಪ್ರಸ್ತುತ ಹವಾಮಾನ ಪರಿಸ್ಥಿತಿ',
      nextAction: 'ಮುಂದಿನ ಸಲಹೆ ಕ್ರಮ',
    },
    actions: {
      startIrrigation: 'ನೀರಾವರಿ ಪ್ರಾರಂಭಿಸಿ',
      stopIrrigation: 'ನೀರಾವರಿ ನಿಲ್ಲಿಸಿ',
      enableAuto: 'ಸ್ವಯಂಚಾಲಿತ ಮೋಡ್',
      setSchedule: 'ವೇಳಾಪಟ್ಟಿ ಉಳಿಸಿ',
      applyScenario: 'ಪರಿಸ್ಥಿತಿ ಅನ್ವಯಿಸಿ',
      resetConditions: 'ಮರುಹೊಂದಿಸಿ',
      uploadSoilPhoto: 'ಮಣ್ಣಿನ ಫೋಟೋ ಅಪ್‌ಲೋಡ್',
      exportCsv: 'CSV ವರದಿ ಡೌನ್‌ಲೋಡ್',
      open3dTwin: '3D ಟ್ವಿನ್ ತೆರೆಯಿರಿ',
    },
    status: {
      good: 'ಉತ್ತಮ',
      attention: 'ಗಮನ ಅಗತ್ಯ',
      warning: 'ಎಚ್ಚರಿಕೆ',
      critical: 'ತುರ್ತು',
      offline: 'ಆಫ್‌ಲೈನ್',
    },
    voice: {
      title: 'ಧ್ವನಿ ಸಹಾಯಕ ಮತ್ತು ನಿಯಂತ್ರಣ',
      speakStatus: 'ಹೊಲದ ಸ್ಥಿತಿ ಕೇಳಿ',
      voiceCommand: 'ಧ್ವನಿ ಆದೇಶ',
      listening: 'ಕೇಳುತ್ತಿದೆ...',
      inputPlaceholder: 'ಆದೇಶವನ್ನು ಟೈಪ್ ಮಾಡಿ ಅಥವಾ ಮಾತನಾಡಿ',
      runCommand: 'ಚಾಲನೆ',
      chips: {
        start_irrigation: 'ಪಂಪ್ ಆನ್',
        stop_irrigation: 'ಪಂಪ್ ಆಫ್',
        rainy: 'ಮಳೆಗಾಲ',
        winter: 'ಚಳಿಗಾಲ',
        summer: 'ಬೇಸಿಗೆ',
        night: 'ರಾತ್ರಿ ಮೋಡ್',
        day: 'ಹಗಲು ಮೋಡ್',
      },
    },
    login: {
      heading: 'ರೈತ ಪೋರ್ಟಲ್ ಲಾಗಿನ್',
      subheading: 'ಸೌರ ವಾಯುಮಂಡಲ ನೀರು ಸಂಗ್ರಹಣೆ ಮತ್ತು ಸ್ಮಾರ್ಟ್ ನೀರಾವರಿ ಡಿಜಿಟಲ್ ಟ್ವಿನ್',
      otpTab: 'ಮೊಬೈಲ್ + OTP',
      passwordTab: 'ಮೊಬೈಲ್ + ಪಾಸ್‌ವರ್ಡ್',
      mobileLabel: 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ (10 ಅಂಕಿಗಳು)',
      nameLabel: 'ರೈತರ ಹೆಸರು',
      villageLabel: 'ಗ್ರಾಮ / ಸ್ಥಳ (ಐಚ್ಛಿಕ)',
      otpLabel: '6-ಅಂಕಿಯ OTP',
      passwordLabel: 'ಪಾಸ್‌ವರ್ಡ್',
      sendOtp: 'OTP ಕಳುಹಿಸಿ',
      verifyLogin: 'OTP ದೃಢೀಕರಿಸಿ ಲಾಗಿನ್ ಆಗಿ',
      signIn: 'ಲಾಗಿನ್ ಆಗಿ',
      createAccount: 'ಖಾತೆ ತೆರೆಯಿರಿ',
      switchToRegister: 'ಹೊಸ ರೈತರೇ? ಖಾತೆ ರಚಿಸಿ',
      switchToSignIn: 'ಈಗಾಗಲೇ ಖಾತೆ ಇದೆಯೇ? ಲಾಗಿನ್ ಆಗಿ',
    },
  },
};
