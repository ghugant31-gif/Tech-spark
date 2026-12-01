import React, { useEffect, useState } from 'react';
import { ArrowRight, Bot, CheckCircle2, Loader2, Play, Share2 } from 'lucide-react';
import type { DisasterIncidentAssessment, PageId } from '../types/disaster';
import { buildSixAgentPipeline } from '../utils/workflowEngine';

interface AgentsPageProps {
  assessment: DisasterIncidentAssessment;
  onNavigate: (page: PageId) => void;
}

export const AgentsPage: React.FC<AgentsPageProps> = ({
  assessment,
  onNavigate,
}) => {
  const [replaying, setReplaying] = useState(false);
  const [stepLimit, setStepLimit] = useState<number>(6);
  const [selectedAgentId, setSelectedAgentId] = useState<number>(1);

  useEffect(() => {
    setStepLimit(6);
    setReplaying(false);
  }, [assessment.id]);

  useEffect(() => {
    if (!replaying) return;
    if (stepLimit >= 6) {
      setReplaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setStepLimit((s) => Math.min(6, s + 1));
    }, 650);
    return () => window.clearTimeout(timer);
  }, [replaying, stepLimit]);

  const pipeline = buildSixAgentPipeline({
    disasterType: assessment.disasterType,
    mediaType: assessment.mediaType,
    dataOrigin: assessment.dataOrigin,
    detections: assessment.detections,
    damageBreakdown: assessment.damageBreakdown,
    georeferencing: assessment.georeferencing,
    recommendations: assessment.recommendations,
    activeStepLimit: stepLimit,
  });

  const selectedAgent =
    pipeline.find((a) => a.id === selectedAgentId) ?? pipeline[0];

  const handleReplay = () => {
    setStepLimit(1);
    setSelectedAgentId(1);
    setReplaying(true);
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <section className="bg-[#0B111E] border border-slate-800/80 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="font-semibold text-orange-400">
              {assessment.dataOrigin}
            </span>
            <span>·</span>
            <span>{assessment.sector}</span>
          </div>
          <h2 className="font-display text-lg font-semibold text-white mt-1">
            Integrated 6-Agent Multi-Agent Assessment Architecture
          </h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Agents share intermediate tensors, detections, coordinates, and facility graphs sequentially across a single unified workflow.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleReplay}
            disabled={replaying}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-60 text-xs sm:text-sm font-medium text-white transition-colors cursor-pointer"
          >
            {replaying ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Play className="w-4 h-4" />
            )}
            <span>{replaying ? 'Executing Pipeline...' : 'Replay 6-Agent Pipeline'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('response')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700 text-xs sm:text-sm font-medium text-slate-200 cursor-pointer"
          >
            <span>View Decision Outputs</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* 6-Agent Pipeline Grid */}
      <section aria-label="AI Agents Pipeline" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {pipeline.map((agent) => {
          const isSelected = selectedAgent.id === agent.id;
          return (
            <button
              key={agent.id}
              type="button"
              onClick={() => setSelectedAgentId(agent.id)}
              className={`text-left bg-[#0B111E] border rounded-xl p-4 flex flex-col justify-between gap-4 transition-colors cursor-pointer ${
                isSelected
                  ? 'border-orange-500/80 bg-[#111827]'
                  : 'border-slate-800/80 hover:border-slate-700'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-orange-500/15 border border-orange-500/30 flex items-center justify-center shrink-0">
                      <Bot className="w-4 h-4 text-orange-400" />
                    </div>
                    <div>
                      <p className="font-mono text-[11px] text-slate-400">
                        Agent {agent.id} · {agent.code}
                      </p>
                      <h3 className="font-display text-sm font-semibold text-white">
                        {agent.name}
                      </h3>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap ${
                      agent.status === 'completed'
                        ? 'text-emerald-400'
                        : agent.status === 'running'
                        ? 'text-orange-400'
                        : 'text-slate-500'
                    }`}
                  >
                    {agent.status === 'completed' && (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    {agent.status === 'running' && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                    <span>
                      {agent.status === 'completed'
                        ? 'Completed'
                        : agent.status === 'running'
                        ? 'Running'
                        : 'Queued'}
                    </span>
                  </span>
                </div>

                <p className="text-xs text-slate-400 leading-relaxed">
                  {agent.role}
                </p>

                <div className="bg-[#060911] border border-slate-800/80 rounded-lg p-2.5 text-xs">
                  <p className="text-[11px] text-slate-500">Current Task</p>
                  <p className="text-slate-200 mt-0.5">{agent.currentTask}</p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Progress</span>
                  <span className="font-mono tabular-nums text-white">
                    {agent.progress}%
                  </span>
                </div>
                <div className="h-2 bg-[#060911] rounded-full overflow-hidden border border-slate-800">
                  <div
                    className={`h-full transition-all duration-300 ${
                      agent.status === 'completed'
                        ? 'bg-emerald-500'
                        : 'bg-orange-500'
                    }`}
                    style={{ width: `${agent.progress}%` }}
                  />
                </div>
                <p className="text-xs text-slate-300 line-clamp-2 pt-1">
                  {agent.status === 'idle' ? 'Waiting on upstream agent handoff...' : agent.outputSummary}
                </p>
              </div>
            </button>
          );
        })}
      </section>

      {/* Shared Context & Inter-Agent Handoff Inspector */}
      <section className="bg-[#0B111E] border border-slate-800/80 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Share2 className="w-4 h-4 text-orange-400" />
          <h3 className="font-display text-base font-semibold text-white">
            Shared Context Payload — Agent {selectedAgent.id}: {selectedAgent.name}
          </h3>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-[#111827] border border-slate-800 rounded-lg p-3.5 space-y-2">
            <p className="text-xs font-semibold text-slate-300">
              Upstream Inputs Consumed
            </p>
            <ul className="space-y-1 text-xs text-slate-400">
              {selectedAgent.inputsReceived.map((inp) => (
                <li key={inp}>· {inp}</li>
              ))}
            </ul>
          </div>

          <div className="bg-[#111827] border border-slate-800 rounded-lg p-3.5 space-y-2">
            <p className="text-xs font-semibold text-slate-300">
              Structured Output Summary
            </p>
            <p className="text-xs text-slate-200 leading-relaxed">
              {selectedAgent.outputSummary}
            </p>
          </div>

          <div className="bg-[#060911] border border-slate-800 rounded-lg p-3.5">
            <p className="text-xs font-semibold text-slate-300 mb-2">
              Handoff State Object
            </p>
            <pre className="font-mono text-[11px] text-orange-300 overflow-x-auto">
              {JSON.stringify(selectedAgent.sharedPayload, null, 2)}
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
};
