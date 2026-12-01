import { useEffect, useState } from 'react';
import type {
  ApprovalStatus,
  AuthUser,
  DisasterIncidentAssessment,
  PageId,
  PlatformSettings,
  SystemHealth,
} from './types/disaster';
import { createInitialDemoIncidents } from './data/demoDataset';
import { NavigationShell } from './components/NavigationShell';
import { DashboardPage } from './components/DashboardPage';
import { MonitoringPage } from './components/MonitoringPage';
import { UploadAnalysePage } from './components/UploadAnalysePage';
import { DetectionAndVideoPage } from './components/DetectionAndVideoPage';
import { DamageAssessmentPage } from './components/DamageAssessmentPage';
import { GeoreferencingPage } from './components/GeoreferencingPage';
import { TacticalMapView } from './components/TacticalMapView';
import { AgentsPage } from './components/AgentsPage';
import { ResponsePlanningPage } from './components/ResponsePlanningPage';
import { ReportsPage } from './components/ReportsPage';
import { AuthPage, SettingsPage } from './components/SettingsAndAuthPages';

const DEFAULT_SETTINGS: PlatformSettings = {
  confidenceThreshold: 0.5,
  targetPositionalErrorM: 10,
  edgeGpuEnabled: true,
  edgeNodeTarget: 'Cloud Gemini 4 Hydrogen',
  autoRunAgentsOnUpload: true,
  showDemoBanner: true,
};

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [incidents, setIncidents] = useState<DisasterIncidentAssessment[]>(() =>
    createInitialDemoIncidents()
  );
  const [activeIncidentId, setActiveIncidentId] = useState<string>(
    () => createInitialDemoIncidents()[0].id
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Auth held strictly in memory (never localStorage)
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);

  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_SETTINGS);
  const [systemHealth, setSystemHealth] = useState<SystemHealth>({
    status: 'ok',
    geminiConfigured: false,
    firebaseConfigured: false,
    edgeGpuEndpointConfigured: false,
    edgeArchitecture: 'Modular ONNX / TensorRT Edge-Ready Pipeline',
  });

  useEffect(() => {
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setSystemHealth(data);
      })
      .catch(() => undefined);

    fetch('/api/incidents')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.incidents && Array.isArray(data.incidents) && data.incidents.length > 0) {
          setIncidents((prev) => {
            const existingIds = new Set(prev.map((i) => i.id));
            const newOnes = (data.incidents as DisasterIncidentAssessment[]).filter(
              (i) => !existingIds.has(i.id)
            );
            return [...newOnes, ...prev];
          });
        }
      })
      .catch(() => undefined);
  }, []);

  const activeIncident =
    incidents.find((inc) => inc.id === activeIncidentId) ?? incidents[0];

  const handleAssessmentComplete = (assessment: DisasterIncidentAssessment) => {
    setIncidents((prev) => [assessment, ...prev]);
    setActiveIncidentId(assessment.id);
    setActivePage('detection');
  };

  const handleUpdateRecommendationStatus = (
    incidentId: string,
    recId: string,
    status: ApprovalStatus
  ) => {
    const reviewer = authUser
      ? `${authUser.name} (${authUser.role})`
      : 'Authorized Duty Officer (Session)';
    const timestamp = new Date().toISOString();

    setIncidents((prev) =>
      prev.map((inc) => {
        if (inc.id !== incidentId) return inc;
        return {
          ...inc,
          recommendations: inc.recommendations.map((rec) =>
            rec.id === recId
              ? {
                  ...rec,
                  approvalStatus: status,
                  approvedBy: reviewer,
                  approvedAt: timestamp,
                }
              : rec
          ),
        };
      })
    );
  };

  const handleAuthSuccess = (user: AuthUser, token: string) => {
    setAuthUser(user);
    setAuthToken(token);
    setActivePage('dashboard');
  };

  const handleLogout = () => {
    if (authToken) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      }).catch(() => undefined);
    }
    setAuthUser(null);
    setAuthToken(null);
  };

  const handleResetDemoData = () => {
    const fresh = createInitialDemoIncidents();
    setIncidents(fresh);
    setActiveIncidentId(fresh[0].id);
    setSettings(DEFAULT_SETTINGS);
  };

  return (
    <NavigationShell
      activePage={activePage}
      onNavigate={setActivePage}
      incidents={incidents}
      activeIncident={activeIncident}
      onSelectIncident={setActiveIncidentId}
      sidebarCollapsed={sidebarCollapsed}
      onToggleSidebar={() => setSidebarCollapsed((c) => !c)}
      mobileMenuOpen={mobileMenuOpen}
      onSetMobileMenuOpen={setMobileMenuOpen}
      authUser={authUser}
      onLogout={handleLogout}
      systemHealth={systemHealth}
    >
      {activePage === 'dashboard' && (
        <DashboardPage
          incidents={incidents}
          activeIncident={activeIncident}
          onSelectIncident={setActiveIncidentId}
          onNavigate={setActivePage}
        />
      )}

      {activePage === 'monitoring' && (
        <MonitoringPage
          incidents={incidents}
          activeIncidentId={activeIncident.id}
          onSelectIncident={setActiveIncidentId}
          onNavigate={setActivePage}
        />
      )}

      {activePage === 'upload' && (
        <UploadAnalysePage
          systemHealth={systemHealth}
          settings={settings}
          onAssessmentComplete={handleAssessmentComplete}
        />
      )}

      {activePage === 'detection' && (
        <DetectionAndVideoPage
          assessment={activeIncident}
          settings={settings}
        />
      )}

      {activePage === 'damage' && (
        <DamageAssessmentPage assessment={activeIncident} />
      )}

      {activePage === 'georeferencing' && (
        <GeoreferencingPage assessment={activeIncident} />
      )}

      {activePage === 'map' && (
        <div className="space-y-4">
          <div className="bg-[#0B111E] border border-slate-800/80 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Interactive Disaster & Resource Map
              </h2>
              <p className="text-xs text-slate-400">
                Inspect affected zones, detected persons, damaged structures, blocked roads, hospitals, shelters, relief depots, and staged units.
              </p>
            </div>
            <span className="text-xs font-semibold text-orange-400 whitespace-nowrap">
              {activeIncident.dataOrigin} · {activeIncident.sector}
            </span>
          </div>
          <TacticalMapView
            features={activeIncident.mapFeatures}
            centerLat={activeIncident.georeferencing.latitude}
            centerLon={activeIncident.georeferencing.longitude}
            heightClass="h-[560px]"
            dataOriginLabel={activeIncident.dataOrigin}
          />
        </div>
      )}

      {activePage === 'agents' && (
        <AgentsPage assessment={activeIncident} onNavigate={setActivePage} />
      )}

      {activePage === 'response' && (
        <ResponsePlanningPage
          assessment={activeIncident}
          authUser={authUser}
          onUpdateRecommendationStatus={handleUpdateRecommendationStatus}
          onNavigate={setActivePage}
        />
      )}

      {activePage === 'reports' && (
        <ReportsPage
          incidents={incidents}
          activeIncident={activeIncident}
          onSelectIncident={setActiveIncidentId}
        />
      )}

      {activePage === 'settings' && (
        <SettingsPage
          settings={settings}
          onUpdateSettings={setSettings}
          systemHealth={systemHealth}
          onResetDemoData={handleResetDemoData}
        />
      )}

      {activePage === 'auth' && (
        <AuthPage
          authUser={authUser}
          onAuthSuccess={handleAuthSuccess}
          onLogout={handleLogout}
          firebaseConfigured={systemHealth.firebaseConfigured}
        />
      )}
    </NavigationShell>
  );
}
