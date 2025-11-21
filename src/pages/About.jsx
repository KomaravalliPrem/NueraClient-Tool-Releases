import { GitBranch, Globe, Server, Cloud } from "lucide-react";
import BackButton from "../components/BackButton";
import { useLanguage } from "../contexts/LanguageContext";

export default function About() {
  const { t } = useLanguage();
  // Function to open external links in browser
  const openExternalLink = (url) => {
    if (window.api && window.api.openExternal) {
      window.api.openExternal(url);
    } else {
      // Fallback for web or if API not available
      window.open(url, '_blank');
    }
  };

  // Use a modern, centralized, clean container
  return (
    <div className="flex justify-center w-full min-h-screen bg-gradient-to-br from-white to-[#fdf6f9] dark:from-dark-bg-primary dark:to-slate-900 transition-colors duration-300">
      <div className="p-8 max-w-4xl w-full text-gray-900 dark:text-dark-text-primary">
        <BackButton to="/" label="Back to Home" />

        {/* ========================================================== */}
        {/* === SECTION 1: APP OVERVIEW (The "Hero" Section)       === */}
        {/* ========================================================== */}
        <div className="text-center pt-8 pb-10 border-b border-gray-200 dark:border-dark-border mb-10">
          <div className="flex flex-col items-center">
            {/* Unique, simplified logo display */}
            <div className="w-20 h-20 bg-[#7c3aed] dark:bg-dark-accent-purple rounded-2xl flex items-center justify-center shadow-2xl mb-4">
              <span className="text-white text-3xl font-bold">MV</span> 
            </div>
            
            <h1 className="text-4xl font-extrabold text-gray-800 dark:text-dark-text-primary mb-2">{t('mqttView')}</h1>
            <p className="text-gray-600 dark:text-dark-text-secondary text-xl mb-4">{t('yourModernMqttCompanion')}</p>
            
            <div className="flex items-center space-x-4">
                <span className="bg-green-100 text-green-700 font-semibold px-5 py-2 rounded-full text-md shadow-sm">
                    {t('version')} 1.0.1
                </span>
            </div>
          </div>
        </div>

        {/* ========================================================== */}
        {/* === SECTION 2: NUERAMQ PROMOTION (NEW FOCAL POINT)     === */}
        {/* ========================================================== */}
        <div className="bg-gradient-to-r from-[#7c3aed] to-purple-600 dark:from-purple-700 dark:to-purple-800 p-8 rounded-xl shadow-2xl dark:shadow-dark-xl mb-10 text-white backdrop-blur-sm">
            <div className="flex flex-col md:flex-row justify-between items-center">
                <div className="flex items-center mb-4 md:mb-0">
                    <Cloud className="w-8 h-8 mr-4 text-white" />
                    <div>
                        <h2 className="text-2xl font-bold">{t('getDedicatedMqttServer')}</h2>
                        <p className="text-purple-100 text-lg">{t('unlockPowerOfIot')}</p>
                    </div>
                </div>
                <button 
                   onClick={() => openExternalLink("https://main.d14m0psm74yhwh.amplifyapp.com/")}
                   className="flex items-center px-6 py-3 bg-white dark:bg-slate-100 text-[#7c3aed] dark:text-purple-700 font-bold rounded-lg shadow-xl hover:bg-gray-100 dark:hover:bg-slate-200 transition duration-200 whitespace-nowrap cursor-pointer">
                    {t('learnMore')} &rarr;
                </button>
            </div>
        </div>


        {/* ========================================================== */}
        {/* === SECTION 3: ABOUT / PITCH                           === */}
        {/* ========================================================== */}
        <div className="bg-white/90 dark:bg-dark-bg-secondary/90 backdrop-blur-sm p-8 rounded-xl shadow-lg dark:shadow-dark-lg border border-gray-200 dark:border-dark-border mb-10 transition-colors duration-300">
          <h2 className="text-2xl font-bold text-gray-800 dark:text-dark-text-primary mb-3">{t('aboutThisApplication')}</h2>
          <p className="text-gray-700 dark:text-dark-text-secondary mb-4 leading-relaxed">
            {t('aboutDescription1')}
          </p>
          <p className="text-gray-700 dark:text-dark-text-secondary leading-relaxed">
            {t('aboutDescription2')}
          </p>
        </div>

        {/* ========================================================== */}
        {/* === SECTION 4: KEY FEATURES / TECH STACK               === */}
        {/* ========================================================== */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-10">
            {/* Key Features Block */}
            <div className="bg-white/90 dark:bg-dark-bg-secondary/90 backdrop-blur-sm p-6 rounded-xl shadow-md dark:shadow-dark-md border border-gray-100 dark:border-dark-border transition-colors duration-300">
                <h2 className="text-xl font-semibold text-gray-800 dark:text-dark-text-primary mb-4 flex items-center">
                    <Server className="w-5 h-5 mr-2 text-red-500 dark:text-dark-accent-red" /> {t('keyFeatures')}
                </h2>
                <ul className="space-y-3 text-sm text-gray-700 dark:text-dark-text-secondary">
                    <li className="flex items-center">✅ {t('feature1')}</li>
                    <li className="flex items-center">✅ {t('feature2')}</li>
                    <li className="flex items-center">✅ {t('feature3')}</li>
                    <li className="flex items-center">✅ {t('feature4')}</li>
                    <li className="flex items-center">✅ {t('feature5')}</li>
                </ul>
            </div>

            {/* Tech Stack Block */}
            <div className="bg-white/90 dark:bg-dark-bg-secondary/90 backdrop-blur-sm p-6 rounded-xl shadow-md dark:shadow-dark-md border border-gray-100 dark:border-dark-border transition-colors duration-300">
                <h2 className="text-xl font-semibold text-gray-800 dark:text-dark-text-primary mb-4 flex items-center">
                    <GitBranch className="w-5 h-5 mr-2 text-blue-500 dark:text-dark-accent-blue" /> {t('builtWith')}
                </h2>
                <ul className="space-y-3 text-sm text-gray-700 dark:text-dark-text-secondary">
                    <li><strong className="text-gray-900 dark:text-dark-text-primary">{t('tech1')}</strong>: {t('tech1Desc')}</li>
                    <li><strong className="text-gray-900 dark:text-dark-text-primary">{t('tech2')}</strong>: {t('tech2Desc')}</li>
                    <li><strong className="text-gray-900 dark:text-dark-text-primary">{t('tech3')}</strong>: {t('tech3Desc')}</li>
                    <li><strong className="text-gray-900 dark:text-dark-text-primary">{t('tech4')}</strong>: {t('tech4Desc')}</li>
                </ul>
            </div>
        </div>

        {/* ========================================================== */}
        {/* === SECTION 5: CALL TO ACTION / LINKS                  === */}
        {/* ========================================================== */}
        <div className="flex justify-center space-x-6 pb-10">
            {/* GitHub Link */}
            <button 
               onClick={() => openExternalLink("https://github.com")}
               className="flex items-center px-6 py-3 bg-gray-800 dark:bg-slate-700 text-white rounded-lg shadow-lg hover:bg-gray-700 dark:hover:bg-slate-600 transition duration-200 cursor-pointer">
                <GitBranch className="w-5 h-5 mr-2" /> {t('github')}
            </button>
            
            {/* Website Link */}
            <button 
               onClick={() => openExternalLink("https://main.d2vw71skdczjat.amplifyapp.com/")}
               className="flex items-center px-6 py-3 bg-[#7c3aed] dark:bg-dark-accent-purple text-white rounded-lg shadow-lg hover:bg-purple-700 dark:hover:bg-purple-600 transition duration-200 cursor-pointer">
                <Globe className="w-5 h-5 mr-2" /> {t('website')}
            </button>
        </div>
        
        {/* ========================================================== */}
        {/* === SECTION 6: FOOTER (Copyright)                      === */}
        {/* ========================================================== */}
        <div className="text-center text-sm text-gray-500 dark:text-dark-text-muted pt-5 border-t border-gray-200 dark:border-dark-border">
            <p>&copy; {new Date().getFullYear()} {t('mqttView')}. {t('allRightsReserved')}</p>
        </div>

      </div>
    </div>
  );
}
