'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import './globals.css';
import { LangProvider, useLang } from '@/lib/LangContext';
import { t, getDir } from '@/lib/i18n';
import type { Lang } from '@/lib/i18n';

const navItems: { href: string; icon: string; key: string }[] = [
  { href: '/', icon: '📊', key: 'dashboard' },
  { href: '/products', icon: '📦', key: 'products' },
  { href: '/customers', icon: '👥', key: 'customers' },
  { href: '/sales', icon: '💰', key: 'sales' },
  { href: '/reports', icon: '📈', key: 'reports' },
  { href: '/import-export', icon: '🔄', key: 'importExport' },
];

function NavLink({ href, icon, label, isActive, dir }: { href: string; icon: string; label: string; isActive: boolean; dir: 'ltr' | 'rtl' }) {
  return (
    <Link
      href={href}
      className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive ? 'bg-blue-600 text-white' : 'text-gray-300 hover:bg-gray-700 hover:text-white'}`}
      style={{ direction: dir as any }}
    >
      <span>{icon}</span>
      <span className="text-sm font-medium">{label}</span>
    </Link>
  );
}

function Sidebar() {
  const pathname = usePathname();
  const { lang, setLang } = useLang();
  const dir = getDir(lang);
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside className={`bg-gray-900 text-white flex flex-col transition-all duration-200 ${collapsed ? 'w-16' : 'w-56'} h-screen fixed left-0 top-0 z-50`}>
      <div className="flex items-center justify-between p-4 border-b border-gray-700">
        {!collapsed && <h1 className="font-bold text-lg truncate" style={{ direction: dir }}>{t('appName', lang)}</h1>}
        <button onClick={() => setCollapsed(!collapsed)} className="text-gray-400 hover:text-white text-xl p-1">
          {collapsed ? '▶' : '◀'}
        </button>
      </div>
      <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
        {navItems.map(item => (
          <NavLink
            key={item.href}
            href={item.href}
            icon={item.icon}
            label={t(item.key as any, lang)}
            isActive={pathname === item.href}
            dir={dir}
          />
        ))}
      </nav>
      <div className="p-2 border-t border-gray-700">
        <button
          onClick={() => setLang(lang === 'en' ? 'ur' : 'en')}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded bg-gray-800 hover:bg-gray-700 text-sm"
        >
          <span>{lang === 'en' ? '🇵🇰' : '🇬🇧'}</span>
          <span>{lang === 'en' ? t('urdu', lang) : t('english', lang)}</span>
        </button>
      </div>
    </aside>
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body className="bg-gray-100 min-h-screen">
        <LangProvider>
          <InnerLayout>{children}</InnerLayout>
        </LangProvider>
      </body>
    </html>
  );
}

function InnerLayout({ children }: { children: React.ReactNode }) {
  const { lang } = useLang();
  const dir = getDir(lang);

  return (
    <div style={{ direction: dir as any }} className="flex">
      <Sidebar />
      <main className="flex-1 ml-56 p-6 min-h-screen">
        {children}
      </main>
    </div>
  );
}
