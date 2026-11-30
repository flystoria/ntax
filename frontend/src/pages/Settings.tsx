import { ArrowLeft, BarChart2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Settings() {
  const { logout } = useAuth();
  return (
    <div className="bg-[#F5F5F5] min-h-screen">
      {/* Header */}
      <header className="bg-white sticky top-0 z-10 px-6 pt-12 pb-4 flex items-center border-b border-gray-100">
        <ArrowLeft size={24} className="text-acorns-green mr-4" />
        <h1 className="text-xl text-acorns-green font-normal">Settings</h1>
      </header>

      {/* List */}
      <div className="bg-white mb-2">
        <div className="flex justify-between items-center px-6 py-4 border-b border-gray-100 text-sm font-semibold text-gray-500">
          <span>Country/region</span>
          <span>Collecting</span>
        </div>

        <div className="flex justify-between items-center px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-4">
            <span className="text-xl">🇦🇺</span>
            <span className="text-gray-900">Australia</span>
          </div>
          <span className="text-gray-400">—</span>
        </div>
        
        <div className="flex justify-between items-center px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-4">
            <span className="text-xl">🇨🇦</span>
            <span className="text-gray-900">Canada</span>
          </div>
          <span className="text-gray-400">—</span>
        </div>

        <div className="flex justify-between items-center px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-4">
            <span className="text-xl">🇪🇺</span>
            <span className="text-gray-900">European Union</span>
          </div>
          <span className="text-gray-400">—</span>
        </div>

        <div className="flex justify-between items-center px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-4">
            <span className="text-xl">🇭🇰</span>
            <span className="text-gray-900">Hong Kong SAR</span>
          </div>
          <span className="text-gray-400">—</span>
        </div>

        <div className="flex justify-between items-center px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-4">
            <span className="text-xl">🇳🇬</span>
            <span className="text-gray-900">Nigeria (NTAX)</span>
          </div>
          <span className="text-gray-400">—</span>
        </div>

        <div className="px-6 py-4 border-b border-gray-100">
          <button className="text-[#3b5998] font-medium text-sm flex items-center">
            Show all countries/regions <span className="ml-1 text-[10px]">▼</span>
          </button>
        </div>

        <div className="px-6 py-6 border-b border-gray-100 bg-[#F9F9FB] flex gap-4 items-start">
          <BarChart2 className="text-[#3b5998] shrink-0" size={20} />
          <p className="text-gray-600 text-sm leading-relaxed">
            For a summary of your collected taxes, review your <a href="#" className="text-[#3b5998] underline">taxes report</a>.
          </p>
        </div>
      </div>

      <div className="bg-white py-6 px-6">
        <h2 className="text-lg font-bold text-gray-900 mb-4">Duties and import taxes</h2>
        <h3 className="text-md font-bold text-gray-900 mb-2">Collecting duties and import taxes at checkout</h3>
        <p className="text-gray-600 text-sm leading-relaxed mb-6">
          Help international customers avoid unexpected fees by collecting duties and import taxes at checkout.
        </p>
        <button
          onClick={logout}
          className="w-full py-3.5 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl transition-colors text-sm shadow-md"
        >
          Log Out Account
        </button>
      </div>
    </div>
  );
}
