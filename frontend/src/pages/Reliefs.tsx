
import { ArrowLeft, Search, Briefcase, MapPin } from 'lucide-react';

export default function Reliefs() {
  return (
    <div className="bg-[#F5F5F5] min-h-screen">
      {/* Header */}
      <header className="bg-white sticky top-0 z-10 px-6 pt-12 pb-4 flex items-center border-b border-gray-100">
        <ArrowLeft size={24} className="text-black mr-6" />
        <h1 className="font-semibold text-lg flex-1 text-center pr-8">Relief Finder</h1>
      </header>

      {/* Featured Relief Card */}
      <div className="p-6">
        <div className="bg-[#EAEBEF] rounded-2xl p-6 relative overflow-hidden">
          <div className="absolute top-4 right-4 bg-white px-3 py-1 rounded-full text-xs font-semibold shadow-sm z-10">
            High Value
          </div>
          
          <div className="flex gap-4 items-center mb-6 relative z-10">
            <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center shadow-sm text-acorns-green">
              <Briefcase size={28} />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900 leading-tight">Small Co.<br/>Exemption</h2>
              <p className="text-gray-500">CIT Relief</p>
            </div>
          </div>

          <div className="relative z-10 flex items-center text-acorns-green font-semibold text-sm">
             <MapPin size={16} className="mr-1" />
             Federal (NRS)
          </div>

          {/* Abstract background graphic */}
          <div className="absolute right-[-20px] bottom-[-20px] w-48 h-32 bg-acorns-green rounded-tl-full opacity-90 flex items-center justify-center">
             <div className="w-16 h-8 bg-black/20 rounded-full blur-sm mt-8"></div>
          </div>
        </div>
      </div>

      <div className="h-2 bg-gray-200 w-full"></div>

      {/* List */}
      <div className="px-6 py-6">
        <h3 className="text-xl font-bold mb-6">Available to you</h3>
        
        <div className="bg-white rounded-2xl p-4 shadow-sm mb-4 flex gap-4">
          <div className="w-14 h-14 bg-green-50 rounded-full flex items-center justify-center text-acorns-green">
            <Briefcase size={24} />
          </div>
          <div>
            <h4 className="font-bold text-gray-900">Rent Relief - Individual</h4>
            <p className="text-gray-500 text-sm mb-1">State IRS</p>
            <div className="flex items-center text-acorns-green text-sm font-medium mb-3">
              <MapPin size={14} className="mr-1" />
              Lagos
            </div>
            <span className="bg-gray-100 text-gray-600 px-3 py-1 rounded-full text-xs font-semibold">
              Est. Save ₦240k
            </span>
          </div>
        </div>

      </div>

      {/* Search Bar at bottom */}
      <div className="fixed bottom-20 left-0 w-full px-6 pointer-events-none">
        <div className="bg-white rounded-full shadow-lg p-3 flex items-center gap-3 pointer-events-auto border border-gray-100">
          <Search size={20} className="text-gray-400 ml-2" />
          <input 
            type="text" 
            placeholder="Search reliefs or keywords" 
            className="flex-1 outline-none text-sm placeholder-gray-400 bg-transparent"
          />
        </div>
      </div>
    </div>
  );
}
