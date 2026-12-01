import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Database,
  KeyRound,
  LogIn,
  RotateCcw,
  Server,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import type {
  AuthUser,
  PlatformSettings,
  SystemHealth,
} from '../types/disaster';

interface SettingsPageProps {
  settings: PlatformSettings;
  onUpdateSettings: (next: PlatformSettings) => void;
  systemHealth: SystemHealth;
  onResetDemoData: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  onUpdateSettings,
  systemHealth,
  onResetDemoData,
}) => {
  const [savedNotice, setSavedNotice] = useState('');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSavedNotice('Pipeline settings updated for current operator session.');
    window.setTimeout(() => setSavedNotice(''), 3000);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Integration Readiness Diagnostics */}
      <section className="bg-[#0B111E] border border-slate-800/80 rounded-xl p-5 space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">
            External Integrations & Security Architecture
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            All API credentials remain strictly server-side. Configure optional integrations in environment secrets or project files as detailed below.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-[#111827] border border-slate-800 rounded-lg p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                <Server className="w-4 h-4 text-orange-400" />
                Gemini AI Vision
              </span>
              <span
                className={`text-[11px] font-semibold ${
                  systemHealth.geminiConfigured ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {systemHealth.geminiConfigured ? 'Connected' : 'Not Configured'}
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {systemHealth.geminiConfigured
                ? 'Server-side gemini-4-hydrogen endpoint is active via process.env.GEMINI_API_KEY.'
                : 'Add GEMINI_API_KEY in Settings > Secrets on the host environment to enable live multimodal analysis.'}
            </p>
          </div>

          <div className="bg-[#111827] border border-slate-800 rounded-lg p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                <Database className="w-4 h-4 text-sky-400" />
                Firebase Auth & DB
              </span>
              <span
                className={`text-[11px] font-semibold ${
                  systemHealth.firebaseConfigured ? 'text-emerald-400' : 'text-slate-400'
                }`}
              >
                {systemHealth.firebaseConfigured ? 'Configured' : 'Local Server Auth'}
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {systemHealth.firebaseConfigured
                ? 'Firebase configuration detected.'
                : 'Using secure server-side scrypt auth + session store. Provision Firebase to enable persistent cloud Firestore sync.'}
            </p>
          </div>

          <div className="bg-[#111827] border border-slate-800 rounded-lg p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                <Cpu className="w-4 h-4 text-emerald-400" />
                Edge / Embedded GPU
              </span>
              <span className="text-[11px] font-semibold text-sky-400">
                {systemHealth.edgeGpuEndpointConfigured ? 'Node Linked' : 'Modular Ready'}
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Architecture abstracts inference behind /api/analyze so Jetson Orin / TensorRT edge nodes can attach via EDGE_GPU_ENDPOINT.
            </p>
          </div>
        </div>
      </section>

      {/* Pipeline & Edge Inference Configuration */}
      <form
        onSubmit={handleSave}
        className="bg-[#0B111E] border border-slate-800/80 rounded-xl p-5 space-y-5"
      >
        <h3 className="font-display text-base font-semibold text-white">
          Detection & Edge Inference Parameters
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label
              htmlFor="conf-slider"
              className="flex items-center justify-between text-xs font-medium text-slate-300 mb-2"
            >
              <span>Detection Confidence Threshold</span>
              <span className="font-mono text-orange-400 tabular-nums">
                {Math.round(settings.confidenceThreshold * 100)}%
              </span>
            </label>
            <input
              id="conf-slider"
              type="range"
              min={0.4}
              max={0.95}
              step={0.05}
              value={settings.confidenceThreshold}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  confidenceThreshold: Number(e.target.value),
                })
              }
              className="w-full accent-orange-500"
            />
          </div>

          <div>
            <label
              htmlFor="error-target-input"
              className="block text-xs font-medium text-slate-300 mb-2"
            >
              Georeferencing Mean Error Target (meters)
            </label>
            <input
              id="error-target-input"
              type="number"
              min={1}
              max={50}
              value={settings.targetPositionalErrorM}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  targetPositionalErrorM: Math.max(1, Number(e.target.value) || 10),
                })
              }
              className="w-full bg-[#111827] border border-slate-700 rounded-lg px-3 py-2 text-sm font-mono text-white"
            />
          </div>

          <div>
            <label
              htmlFor="edge-target-select"
              className="block text-xs font-medium text-slate-300 mb-2"
            >
              Inference Execution Target
            </label>
            <select
              id="edge-target-select"
              value={settings.edgeNodeTarget}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  edgeNodeTarget: e.target.value as PlatformSettings['edgeNodeTarget'],
                })
              }
              className="w-full bg-[#111827] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
            >
              <option value="Cloud Gemini 4 Hydrogen">Cloud Gemini 4 Hydrogen</option>
              <option value="Edge TensorRT (Jetson Orin)">Edge TensorRT (Jetson Orin)</option>
              <option value="Hybrid Cloud + Edge">Hybrid Cloud + Edge</option>
            </select>
          </div>

          <div className="flex items-center justify-between bg-[#111827] border border-slate-800 rounded-lg px-4 py-3">
            <div>
              <p className="text-xs font-medium text-white">
                Edge GPU Pre-Tiling Pipeline
              </p>
              <p className="text-[11px] text-slate-400">
                Enable local hardware tile partitioning when deployed on UAV companion computer
              </p>
            </div>
            <input
              type="checkbox"
              aria-label="Enable Edge GPU Pre-Tiling Pipeline"
              checked={settings.edgeGpuEnabled}
              onChange={(e) =>
                onUpdateSettings({ ...settings, edgeGpuEnabled: e.target.checked })
              }
              className="w-4 h-4 accent-orange-500"
            />
          </div>
        </div>

        {savedNotice && (
          <p className="text-xs text-emerald-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            <span>{savedNotice}</span>
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
          <button
            type="button"
            onClick={onResetDemoData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-300 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Demo Dataset</span>
          </button>

          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs sm:text-sm font-medium text-white cursor-pointer"
          >
            Save Configuration
          </button>
        </div>
      </form>
    </div>
  );
};

interface AuthPageProps {
  authUser: AuthUser | null;
  onAuthSuccess: (user: AuthUser, token: string) => void;
  onLogout: () => void;
  firebaseConfigured: boolean;
}

export const AuthPage: React.FC<AuthPageProps> = ({
  authUser,
  onAuthSuccess,
  onLogout,
  firebaseConfigured,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<AuthUser['role']>('Incident Commander');
  const [organization, setOrganization] = useState('Regional Emergency Operations');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body =
        mode === 'login'
          ? { email, password }
          : { name, email, password, role, organization };

      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.message || 'Authentication request failed.');
      }
      onAuthSuccess(data.user, data.token);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to authenticate.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoOperatorLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const resp = await fetch('/api/auth/demo', { method: 'POST' });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.message || 'Demo login failed.');
      onAuthSuccess(data.user, data.token);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Demo login failed.');
    } finally {
      setLoading(false);
    }
  };

  if (authUser) {
    return (
      <div className="max-w-lg mx-auto bg-[#0B111E] border border-slate-800/80 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Active Responder Session
            </h2>
            <p className="text-xs text-slate-400">
              Authenticated via {firebaseConfigured ? 'Firebase Auth' : 'Server Scrypt Session'}
            </p>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-3 text-xs bg-[#111827] border border-slate-800 rounded-lg p-4">
          <div>
            <dt className="text-slate-400">Name</dt>
            <dd className="text-white font-semibold mt-0.5">{authUser.name}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Role</dt>
            <dd className="text-orange-400 font-semibold mt-0.5">{authUser.role}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Email</dt>
            <dd className="text-slate-200 font-mono mt-0.5 truncate">{authUser.email}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Organization</dt>
            <dd className="text-slate-200 mt-0.5 truncate">{authUser.organization}</dd>
          </div>
        </dl>

        <button
          type="button"
          onClick={onLogout}
          className="w-full py-2.5 rounded-lg bg-red-600 hover:bg-red-500 text-sm font-medium text-white cursor-pointer"
        >
          Sign Out of Operator Session
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto bg-[#0B111E] border border-slate-800/80 rounded-xl p-6 space-y-5">
      <div className="space-y-1">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <KeyRound className="w-3.5 h-3.5 text-orange-400" />
          <span>
            {firebaseConfigured
              ? 'Firebase Auth Active'
              : 'Local Secure Server Auth (Firebase Optional)'}
          </span>
        </div>
        <h2 className="font-display text-xl font-bold text-white">
          Emergency Operator Access
        </h2>
        <p className="text-xs text-slate-400">
          Sign in or register an authorized responder account to approve emergency response plans.
        </p>
      </div>

      {/* Mode Switch */}
      <div className="grid grid-cols-2 gap-1 p-1 bg-[#111827] rounded-lg border border-slate-800">
        <button
          type="button"
          onClick={() => {
            setMode('login');
            setError('');
          }}
          className={`py-2 rounded-md text-xs font-medium transition-colors cursor-pointer ${
            mode === 'login' ? 'bg-orange-600 text-white' : 'text-slate-400 hover:text-white'
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('register');
            setError('');
          }}
          className={`py-2 rounded-md text-xs font-medium transition-colors cursor-pointer ${
            mode === 'register' ? 'bg-orange-600 text-white' : 'text-slate-400 hover:text-white'
          }`}
        >
          Register Operator
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {mode === 'register' && (
          <>
            <div>
              <label htmlFor="auth-name" className="block text-xs text-slate-300 mb-1">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Dr. Aarav Mehta"
                className="w-full bg-[#111827] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="auth-role" className="block text-xs text-slate-300 mb-1">
                  Command Role
                </label>
                <select
                  id="auth-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as AuthUser['role'])}
                  className="w-full bg-[#111827] border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
                >
                  <option value="Incident Commander">Incident Commander</option>
                  <option value="GIS Analyst">GIS Analyst</option>
                  <option value="Field Responder">Field Responder</option>
                  <option value="Relief Coordinator">Relief Coordinator</option>
                </select>
              </div>
              <div>
                <label htmlFor="auth-org" className="block text-xs text-slate-300 mb-1">
                  Agency / Unit
                </label>
                <input
                  id="auth-org"
                  type="text"
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  className="w-full bg-[#111827] border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
                />
              </div>
            </div>
          </>
        )}

        <div>
          <label htmlFor="auth-email" className="block text-xs text-slate-300 mb-1">
            Official Email
          </label>
          <input
            id="auth-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="operator@agency.gov"
            className="w-full bg-[#111827] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
          />
        </div>

        <div>
          <label htmlFor="auth-password" className="block text-xs text-slate-300 mb-1">
            Password
          </label>
          <input
            id="auth-password"
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 6 characters"
            className="w-full bg-[#111827] border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
          />
        </div>

        {error && (
          <div className="p-2.5 rounded-lg bg-red-950/60 border border-red-700/60 flex items-center gap-2 text-xs text-red-200">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-60 text-sm font-semibold text-white cursor-pointer"
        >
          {mode === 'login' ? (
            <LogIn className="w-4 h-4" />
          ) : (
            <UserPlus className="w-4 h-4" />
          )}
          <span>{mode === 'login' ? 'Sign In' : 'Create Responder Account'}</span>
        </button>
      </form>

      <div className="pt-3 border-t border-slate-800">
        <button
          type="button"
          disabled={loading}
          onClick={handleDemoOperatorLogin}
          className="w-full py-2.5 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
        >
          Continue with Demo Incident Commander Session
        </button>
      </div>
    </div>
  );
};
