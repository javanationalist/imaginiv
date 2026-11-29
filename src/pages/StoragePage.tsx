/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldAlert, LogOut, ArrowLeft } from 'lucide-react';
import { AdminDashboardPage } from './AdminDashboardPage';
import { storageService } from '../services/storageService';
import { authService } from '../services/authService';
import { LoadingState } from '../components/common/LoadingState';
import { ForestBackdrop } from '../components/common/VillageArtwork';

export const StoragePage: React.FC = () => {
  const [authState, setAuthState] = useState<{
    checking: boolean;
    authorized: boolean;
    error: string | null;
  }>({
    checking: true,
    authorized: false,
    error: null,
  });

  const navigate = useNavigate();

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Storage Manager — Imaginiv Admin';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  useEffect(() => {
    let active = true;

    storageService.verifyAdminAccess().then((res) => {
      if (!active) return;
      setAuthState({
        checking: false,
        authorized: res.authorized,
        error: res.error,
      });
    });

    return () => {
      active = false;
    };
  }, []);

  const handleSignOut = async () => {
    await authService.logout();
    navigate('/login', { replace: true });
  };

  if (authState.checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#EDE3CE]">
        <LoadingState message="Verifying administrator storage permissions..." />
      </div>
    );
  }

  if (!authState.authorized) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#FAF3E6] text-[#381E0A] relative overflow-hidden">
        <ForestBackdrop />
        <div className="relative z-10 w-full max-w-md game-parchment p-6 sm:p-8 rounded-2xl border-2 border-[#542E10] shadow-[0_8px_0_#2B1302,0_16px_32px_rgba(0,0,0,0.3)] text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-red-100 border-2 border-red-400 text-red-700 flex items-center justify-center">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h1 className="font-display text-xl text-[#381E0A]">Administrator Access Required</h1>
          <p className="text-xs sm:text-sm font-semibold text-[#5C3210] leading-relaxed">
            {authState.error ||
              'Your account is not authorized to access the Imaginiv Storage Manager.'}
          </p>
          <div className="pt-3 border-t-2 border-[#D6BC90] flex flex-col sm:flex-row items-center justify-center gap-2.5">
            <Link
              to="/"
              className="w-full sm:w-auto game-btn-wood text-xs !py-2.5 !px-4 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return Home</span>
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full sm:w-auto game-btn-blue text-xs !py-2.5 !px-4 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Switch Account</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <AdminDashboardPage initialMode="storage" />;
};
