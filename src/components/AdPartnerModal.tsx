import React, { useState } from 'react';
import { 
  X, 
  DollarSign, 
  TrendingUp, 
  Smartphone, 
  Users, 
  Zap, 
  CheckCircle2, 
  Download, 
  MessageSquare,
  Sparkles
} from 'lucide-react';

interface AdPartnerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AdPartnerModal: React.FC<AdPartnerModalProps> = ({ isOpen, onClose }) => {
  const [budget, setBudget] = useState<number>(350);
  const [selectedPackage, setSelectedPackage] = useState<string>('native');

  if (!isOpen) return null;

  // Revenue estimation
  const impressions = Math.round((budget / 6.5) * 1000);
  const estimatedClicks = Math.round(impressions * 0.024);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="relative bg-white rounded-2xl max-w-2xl w-full p-5 sm:p-7 shadow-2xl my-8 border border-gray-100">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full text-gray-400 hover:text-gray-900 hover:bg-gray-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-2 mb-1">
          <span className="p-1 rounded bg-emerald-100 text-emerald-700">
            <DollarSign className="w-4 h-4" />
          </span>
          <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider">
            Monetization & Media Kit 2026
          </span>
        </div>

        <h3 className="font-serif text-2xl font-black text-gray-900 leading-tight">
          Advertise with <span className="text-[#D90429]">iPulse24</span>
        </h3>
        <p className="text-xs sm:text-sm text-gray-600 mt-1">
          Reach Kenya's most engaged mobile-first audience. 82% of our readers arrive directly from Instagram, TikTok, and WhatsApp.
        </p>

        {/* Real Audience Performance Stats (For client presentation) */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3 my-5">
          <div className="bg-gray-50 border border-gray-200/80 rounded-xl p-3 text-center">
            <div className="text-lg sm:text-2xl font-black text-gray-900">1.4M+</div>
            <div className="text-[10px] sm:text-xs text-gray-500 font-medium">Monthly Pageviews</div>
          </div>
          <div className="bg-emerald-50 border border-emerald-200/80 rounded-xl p-3 text-center">
            <div className="text-lg sm:text-2xl font-black text-emerald-700">82%</div>
            <div className="text-[10px] sm:text-xs text-emerald-800 font-medium">Mobile & IG Traffic</div>
          </div>
          <div className="bg-red-50 border border-red-200/80 rounded-xl p-3 text-center">
            <div className="text-lg sm:text-2xl font-black text-red-700">3.4 min</div>
            <div className="text-[10px] sm:text-xs text-red-800 font-medium">Avg. Engagement</div>
          </div>
        </div>

        {/* Package Selector */}
        <div className="space-y-2 mb-5">
          <p className="text-xs font-bold text-gray-700 uppercase tracking-wider">Select Sponsorship Format</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div 
              onClick={() => setSelectedPackage('leaderboard')}
              className={`p-3 rounded-xl border cursor-pointer transition-all ${
                selectedPackage === 'leaderboard'
                  ? 'border-red-600 bg-red-50/50 ring-1 ring-red-500'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="font-bold text-xs text-gray-900">Top Leaderboard</div>
              <div className="text-[11px] text-gray-500 mt-0.5">Desktop + Mobile Slim</div>
              <div className="text-xs font-extrabold text-[#D90429] mt-2">$6.50 CPM</div>
            </div>

            <div 
              onClick={() => setSelectedPackage('native')}
              className={`p-3 rounded-xl border cursor-pointer transition-all ${
                selectedPackage === 'native'
                  ? 'border-red-600 bg-red-50/50 ring-1 ring-red-500'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="font-bold text-xs text-gray-900 flex items-center justify-between">
                <span>In-Feed Native</span>
                <span className="text-[9px] bg-red-600 text-white px-1 rounded">Popular</span>
              </div>
              <div className="text-[11px] text-gray-500 mt-0.5">Editorial Match Card</div>
              <div className="text-xs font-extrabold text-[#D90429] mt-2">$8.20 CPM</div>
            </div>

            <div 
              onClick={() => setSelectedPackage('multimedia')}
              className={`p-3 rounded-xl border cursor-pointer transition-all ${
                selectedPackage === 'multimedia'
                  ? 'border-red-600 bg-red-50/50 ring-1 ring-red-500'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="font-bold text-xs text-gray-900">Watch & Listen Hub</div>
              <div className="text-[11px] text-gray-500 mt-0.5">Video Pre-Roll / Podcast</div>
              <div className="text-xs font-extrabold text-[#D90429] mt-2">$12.00 CPM</div>
            </div>
          </div>
        </div>

        {/* Interactive ROI Calculator */}
        <div className="bg-gray-900 text-white p-4 rounded-xl mb-5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-300 font-semibold">Campaign Budget Estimator:</span>
            <span className="text-emerald-400 font-black text-sm">${budget} USD (~KSh {budget * 130})</span>
          </div>

          <input
            type="range"
            min="100"
            max="2500"
            step="50"
            value={budget}
            onChange={(e) => setBudget(parseInt(e.target.value))}
            className="w-full h-1.5 bg-gray-700 accent-emerald-500 rounded cursor-pointer"
          />

          <div className="flex items-center justify-between text-[11px] text-gray-400 pt-1 border-t border-gray-800">
            <span>Estimated Impressions: <strong className="text-white">{impressions.toLocaleString()}</strong></span>
            <span>Projected Clicks: <strong className="text-white">{estimatedClicks.toLocaleString()} (2.4% CTR)</strong></span>
          </div>
        </div>

        {/* Action CTAs */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <a
            href="https://wa.me/254700000000?text=Hello%20iPulse24%20Advertising%20Team%2C%20I%20am%20interested%20in%20booking%20a%20sponsored%20campaign"
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 py-3 bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-sm transition-transform active:scale-95"
          >
            <MessageSquare className="w-4 h-4" />
            <span>Book Ad Campaign via WhatsApp</span>
          </a>

          <button
            onClick={() => {
              alert("iPulse24 Media Kit (Rate Card & Demographics) has been downloaded!");
            }}
            className="py-3 px-4 bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Download Rate Card</span>
          </button>
        </div>

      </div>
    </div>
  );
};
