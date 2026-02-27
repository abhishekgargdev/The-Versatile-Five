/**
 * Internationalization (i18n) Module
 * Handles language detection and translation for multilingual support
 */

const enTranslations = require('./translations/en.json');
const arTranslations = require('./translations/ar.json');

// Translation cache
const translations = {
  en: enTranslations,
  ar: arTranslations,
};

// Supported languages
const SUPPORTED_LANGUAGES = ['en', 'ar'];
const DEFAULT_LANGUAGE = 'en';

/**
 * Get nested translation value from object using dot notation
 * @param {object} obj - Translation object
 * @param {string} key - Dot-notation key (e.g., 'auth.invalid_credentials')
 * @returns {string|null} - Translated string or null if not found
 */
const getNestedValue = (obj, key) => {
  const keys = key.split('.');
  let result = obj;
  
  for (const k of keys) {
    if (result && typeof result === 'object' && k in result) {
      result = result[k];
    } else {
      return null;
    }
  }
  
  return typeof result === 'string' ? result : null;
};

/**
 * Translate a message key to the specified language
 * @param {string} key - Translation key (e.g., 'success.login_successful' or 'error.auth.invalid_credentials')
 * @param {string} lang - Language code ('en' or 'ar')
 * @returns {string} - Translated message or original key if not found
 */
const t = (key, lang = DEFAULT_LANGUAGE) => {
  // Normalize language code
  const normalizedLang = lang ? lang.toLowerCase().substring(0, 2) : DEFAULT_LANGUAGE;
  
  // Fallback to default if language not supported
  const targetLang = SUPPORTED_LANGUAGES.includes(normalizedLang) ? normalizedLang : DEFAULT_LANGUAGE;
  
  // Get translation
  const translation = getNestedValue(translations[targetLang], key);
  
  // Return translation if found, otherwise return the key itself
  return translation || key;
};

/**
 * Get bilingual message (both English and Arabic)
 * Returns an object with both language translations
 * @param {string} key - Translation key (e.g., 'success.login_successful' or 'error.auth.invalid_credentials')
 * @returns {object} - { en: "...", ar: "..." }
 */
const getBilingualMessage = (key) => {
  const enMessage = getNestedValue(translations.en, key) || key;
  const arMessage = getNestedValue(translations.ar, key) || key;
  
  return {
    en: enMessage,
    ar: arMessage,
  };
};

/**
 * Detect language from request event
 * Priority: 
 * 1. X-Language header
 * 2. Accept-Language header  
 * 3. Default to English
 * @param {object} event - Lambda event object
 * @returns {string} - Detected language code
 */
const detectLanguage = (event) => {
  // Check for explicit language header
  if (event.headers) {
    // Custom X-Language header (highest priority)
    if (event.headers['X-Language']) {
      return event.headers['X-Language'];
    }
    
    // Custom x-language header (lowercase variant)
    if (event.headers['x-language']) {
      return event.headers['x-language'];
    }
    
    // Accept-Language header (e.g., "en-US,en;q=0.9,ar;q=0.8")
    if (event.headers['Accept-Language'] || event.headers['accept-language']) {
      const acceptLanguage = event.headers['Accept-Language'] || event.headers['accept-language'];
      
      // Parse accept-language header
      const languages = acceptLanguage.split(',').map(lang => {
        const parts = lang.trim().split(';');
        return {
          code: parts[0].trim().substring(0, 2).toLowerCase(),
          q: parseFloat(parts[1]?.replace('q=', '') || '1'),
        };
      });
      
      // Sort by quality and find first supported language
      languages.sort((a, b) => b.q - a.q);
      
      for (const lang of languages) {
        if (SUPPORTED_LANGUAGES.includes(lang.code)) {
          return lang.code;
        }
      }
    }
  }
  
  return DEFAULT_LANGUAGE;
};

/**
 * Get user language from database
 * This should be called after authentication when user ID is available
 * @param {string} userLanguage - Language stored in user profile
 * @returns {string} - Validated language code
 */
const getUserLanguage = (userLanguage) => {
  if (!userLanguage) {
    return DEFAULT_LANGUAGE;
  }
  
  const normalizedLang = userLanguage.toString().toLowerCase().substring(0, 2);
  return SUPPORTED_LANGUAGES.includes(normalizedLang) ? normalizedLang : DEFAULT_LANGUAGE;
};

/**
 * Get user language from database by userId
 * This function fetches the user's language preference from the database
 * @param {string} userId - User ID
 * @param {object} db - Database instance
 * @param {string} tableName - Users table name
 * @returns {Promise<string>} - User's language code
 */
const getUserLanguageFromDB = async (userId, db, tableName) => {
  try {
    if (!userId || !db || !tableName) {
      return DEFAULT_LANGUAGE;
    }
    
    const user = await db.getItem(tableName, { userId });
    
    if (user && user.language) {
      return getUserLanguage(user.language);
    }
    
    // Also check in settings
    if (user && user.settings && user.settings.language) {
      return getUserLanguage(user.settings.language);
    }
    
    return DEFAULT_LANGUAGE;
  } catch (error) {
    console.error('Error fetching user language from DB:', error);
    return DEFAULT_LANGUAGE;
  }
};

/**
 * Create a translate function bound to a specific language
 * Useful for creating context-specific translation functions
 * @param {string} lang - Language code
 * @returns {function} - Bound translation function
 */
const createTranslator = (lang) => {
  return (key) => t(key, lang);
};

/**
 * Get all translations for a specific language
 * @param {string} lang - Language code
 * @returns {object} - All translations for the language
 */
const getTranslations = (lang = DEFAULT_LANGUAGE) => {
  const normalizedLang = lang ? lang.toLowerCase().substring(0, 2) : DEFAULT_LANGUAGE;
  const targetLang = SUPPORTED_LANGUAGES.includes(normalizedLang) ? normalizedLang : DEFAULT_LANGUAGE;
  return translations[targetLang];
};

/**
 * Check if a language is supported
 * @param {string} lang - Language code to check
 * @returns {boolean} - True if supported
 */
const isSupported = (lang) => {
  if (!lang) return false;
  const normalizedLang = lang.toLowerCase().substring(0, 2);
  return SUPPORTED_LANGUAGES.includes(normalizedLang);
};

/**
 * Get list of supported languages
 * @returns {array} - Array of supported language codes
 */
const getSupportedLanguages = () => {
  return [...SUPPORTED_LANGUAGES];
};

module.exports = {
  t,
  getBilingualMessage,
  detectLanguage,
  getUserLanguage,
  getUserLanguageFromDB,
  createTranslator,
  getTranslations,
  isSupported,
  getSupportedLanguages,
  SUPPORTED_LANGUAGES,
  DEFAULT_LANGUAGE,
};

