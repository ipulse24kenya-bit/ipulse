import React, { useState } from 'react';
import { X, Lock, Mail, CheckCircle2, ShieldCheck } from 'lucide-react';

interface SignInModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SignInModal: React.FC<SignInModalProps> = ({ isOpen, onClose }) => {
  const [email, setEmail] = useState('');
  const [signedIn, setSignedIn] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (email) {
      setSignedIn(true);
      setTimeout(() => {
        setSignedIn(false);
        onClose();
      }, 1500);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl relative border border-gray-100">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full text-gray-400 hover:text-gray-900 hover:bg-gray-100"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center mb-6">
          <div className="inline-flex items-baseline mb-2">
            <span className="font-serif text-3xl font-extrabold text-[#D90429]">ipulse</span>
            <span className="font-sans text-sm font-black text-gray-900 ml-0.5">24</span>
          </div>
          <h3 className="text-lg font-bold text-gray-900">Reader Sign In</h3>
          <p className="text-xs text-gray-500 mt-1">
            Access unlimited stories, bookmark favorites, and personalize your Kenya & Global feed.
          </p>
        </div>

        {signedIn ? (
          <div className="py-8 text-center space-y-2">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
            <h4 className="font-bold text-gray-900">Welcome Back!</h4>
            <p className="text-xs text-gray-500">Signing into your iPulse24 profile...</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-[#D90429] hover:bg-[#b50322] text-white font-bold rounded-lg text-xs tracking-wider uppercase transition-colors shadow-sm"
            >
              Continue with Email
            </button>

            <div className="text-[11px] text-gray-500 text-center flex items-center justify-center gap-1.5 pt-2">
              <ShieldCheck className="w-3.5 h-3.5 text-gray-400" />
              <span>Free reader membership • Zero spam policy</span>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
