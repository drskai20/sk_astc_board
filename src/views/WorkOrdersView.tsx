import React, { useState } from 'react';
import { CheckCircle, ClipboardList, Plus, UserCheck, Wrench } from 'lucide-react';
import type { AlarmType, DashboardSnapshot, WorkOrderPriority, WorkOrderStatus } from '../shared/types';

interface WorkOrdersViewProps {
  snapshot: DashboardSnapshot;
  onCreateWorkOrder: (params: {
    storeId: number;
    deviceId: number;
    alarmType: AlarmType;
    priority: WorkOrderPriority;
  }) => Promise<void>;
  onAssign: (workOrderId: number) => Promise<void>;
  onUpdateStatus: (workOrderId: number, status: WorkOrderStatus, note?: string) => Promise<void>;
}

export const WorkOrdersView: React.FC<WorkOrdersViewProps> = ({
  snapshot,
  onCreateWorkOrder,
  onAssign,
  onUpdateStatus,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | WorkOrderStatus>('all');
  const [deviceId, setDeviceId] = useState<number>(snapshot.devices[0]?.id ?? 101);
  const [alarmType, setAlarmType] = useState<AlarmType>('temp_high');
  const [priority, setPriority] = useState<WorkOrderPriority>('high');

  const filtered =
    statusFilter === 'all'
      ? snapshot.workOrders
      : snapshot.workOrders.filter((w) => w.status === statusFilter);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const device = snapshot.devices.find((d) => d.id === deviceId) ?? snapshot.devices[0];
    if (!device) return;
    await onCreateWorkOrder({
      storeId: device.storeId,
      deviceId: device.id,
      alarmType,
      priority,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Work Order Automation & CRM Sync</h2>
          <p className="text-sm text-slate-400">
            Automated rule-driven dispatch, technician load balancing, and CRM synchronization.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['all', 'open', 'assigned', 'in_progress', 'completed'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
                statusFilter === status
                  ? 'bg-cyan-500 text-slate-950'
                  : 'border border-slate-700 bg-slate-900 text-slate-300'
              }`}
            >
              {status.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3">
        {/* Manual Dispatch Form + CRM Card */}
        <div className="space-y-4">
          <form
            onSubmit={handleCreate}
            className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-5"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Plus className="h-4 w-4 text-cyan-400" />
              Create Dispatch Work Order
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-400">Target Equipment</label>
              <select
                value={deviceId}
                onChange={(e) => setDeviceId(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              >
                {snapshot.devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-400">Issue Type</label>
                <select
                  value={alarmType}
                  onChange={(e) => setAlarmType(e.target.value as AlarmType)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                >
                  <option value="temp_high">High Temperature</option>
                  <option value="temp_low">Low Temperature</option>
                  <option value="door_open">Door Seal / Open</option>
                  <option value="unit_stopped">Compressor Stopped</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Priority</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as WorkOrderPriority)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-cyan-500 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Generate Work Order
            </button>
          </form>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-white">CRM & Dispatch Metrics</span>
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
                Active Sync
              </span>
            </div>
            <div className="mt-3 space-y-2 text-slate-300">
              <div className="flex justify-between">
                <span>CRM Synced Records</span>
                <strong className="text-white">{snapshot.metrics.crmSyncedCount}</strong>
              </div>
              <div className="flex justify-between">
                <span>Mean Time to Resolve (MTTR)</span>
                <strong className="text-cyan-300">{snapshot.metrics.averageMttrHours} hrs</strong>
              </div>
              <div className="flex justify-between">
                <span>Auto-Rule Engine</span>
                <strong className="text-emerald-400">Enabled (FDA/IFS)</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Work Order List */}
        <div className="space-y-3 lg:col-span-2">
          {filtered.map((wo) => (
            <div
              key={wo.id}
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <ClipboardList className="h-4 w-4 text-cyan-400" />
                    <span className="font-mono text-sm font-bold text-white">
                      {wo.workOrderNumber}
                    </span>
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] uppercase text-amber-300">
                      {wo.priority}
                    </span>
                    {wo.autoGenerated && (
                      <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-[11px] text-cyan-300">
                        Auto-Rule
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-sm font-medium text-slate-200">
                    {wo.deviceName} • <span className="text-slate-400">{wo.storeName}</span>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-400">
                    Trigger: {wo.alarmType} • Assigned:{' '}
                    <strong className="text-slate-200">{wo.assignedTo || 'Unassigned'}</strong>
                  </div>
                </div>

                <span className="rounded-full border border-slate-700 bg-slate-950 px-3 py-1 text-xs font-semibold capitalize text-cyan-300">
                  {wo.status.replace('_', ' ')}
                </span>
              </div>

              {wo.resolutionNote && (
                <div className="mt-2.5 rounded-lg bg-slate-950/70 px-3 py-2 text-xs text-slate-300">
                  {wo.resolutionNote}
                </div>
              )}

              <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-800/80 pt-3">
                {!wo.assignedTo && (
                  <button
                    type="button"
                    onClick={() => onAssign(wo.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25"
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    Auto-Assign Tech
                  </button>
                )}

                {wo.status !== 'in_progress' && wo.status !== 'completed' && (
                  <button
                    type="button"
                    onClick={() => onUpdateStatus(wo.id, 'in_progress')}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/25"
                  >
                    <Wrench className="h-3.5 w-3.5" />
                    Start Repair
                  </button>
                )}

                {wo.status !== 'completed' && wo.status !== 'closed' && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateStatus(
                        wo.id,
                        'completed',
                        'Refrigeration coil & door seal verified within food safety spec',
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                  >
                    <CheckCircle className="h-3.5 w-3.5" />
                    Mark Completed
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
