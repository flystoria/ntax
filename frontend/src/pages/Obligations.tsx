import { ArrowLeft, HelpCircle } from 'lucide-react';

export default function Obligations() {
  return (
    <div className="bg-[#F5F5F5] min-h-screen pb-24">
      {/* Header */}
      <header className="bg-[#F5F5F5] sticky top-0 z-10 px-6 pt-12 pb-4 flex justify-between items-center border-b border-gray-200">
        <ArrowLeft size={24} className="text-black" />
        <h1 className="font-semibold text-lg">Tax Center</h1>
        <HelpCircle size={24} className="text-black" />
      </header>

      {/* Hero Illustration */}
      <div className="bg-[#F4F1E1] h-48 relative overflow-hidden flex items-end">
        <div className="px-6 pb-6 w-full flex justify-between items-end relative z-10">
           {/* Abstract illustration elements */}
           <div className="w-16 h-24 bg-gray-400 rounded-t-lg"></div>
           <div className="w-24 h-16 bg-acorns-green rounded-lg shadow-lg"></div>
        </div>
      </div>

      {/* Content */}
      <div className="px-6 py-8">
        <h2 className="text-3xl font-bold mb-4">Active Obligations</h2>
        <p className="text-gray-600 mb-8 leading-relaxed text-lg">
          Based on your profile, here are your active NTAX obligations and estimated deadlines.
        </p>

        {/* Table */}
        <div className="bg-white rounded-2xl p-6 shadow-sm mb-6">
          <div className="flex justify-between font-bold text-gray-800 border-b border-gray-100 pb-4 mb-4">
            <span>Tax Type</span>
            <span>Est. Deadline</span>
          </div>
          
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <span className="text-gray-600 font-medium">VAT Return</span>
              <span className="text-gray-900 font-medium text-right">21 May</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600 font-medium">PAYE Remittance</span>
              <span className="text-gray-900 font-medium text-right">10 June</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600 font-medium">CIT (Annual)</span>
              <span className="text-gray-900 font-medium text-right">30 June</span>
            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-gray-100 text-sm text-gray-400 italic">
            The dates listed above are derived from the Nigeria Tax Act 2025.
          </div>
        </div>

        <button className="w-full bg-acorns-green text-white font-semibold py-4 rounded-full shadow-lg hover:bg-[#68B640] transition-colors">
          View Tax FAQs
        </button>
      </div>
    </div>
  );
}
