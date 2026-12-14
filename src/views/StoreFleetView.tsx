import React, { useState } from 'react';
import { Building2, MapPin, Plus, Sliders, Thermometer } from 'lucide-react';
import type { AlertThresholds, DashboardSnapshot, Device } from '../shared/types';

interface StoreFleetViewProps {
  snapshot: DashboardSnapshot;
  onRegisterDevice: (input: {
    storeId: number;
    name: string;
    type: Device['type'];
    unitType: Device['unitType'];
    manufacturer: string;
    capacity: number;
  }) => Promise<void>;
  onUpdateThresholds: (deviceId: number, thresholds: Partial<AlertThresholds>) => Promise<void>;
}

export const StoreFleetView: React.FC<StoreFleetViewProps> = ({
  snapshot,
  onRegisterDevice,
  onUpdateThresholds,
}) => {
  const [selectedStoreId, setSelectedStoreId] = useState<number | 'all'>('all');
  const [newName, setNewName] = useState('');
  const [newStoreId, setNewStoreId] = useState<number>(snapshot.stores[0]?.id ?? 1);
  const [newType, setNewType] = useState<Device['type']>('refrigerator');
  const [newUnitType, setNewUnitType] = useState<Device['unitType']>('full');
  const [newManufacturer, setNewManufacturer] = useState('True Manufacturing');
  const [editingDevice, setEditingDevice] = useState<Device | null>(null);
  const [highLimit, setHighLimit] = useState<string>('5');
  const [lowLimit, setLowLimit] = useState<string>('0');

  const filteredDevices =
    selectedStoreId === 'all'
      ? snapshot.devices
      : snapshot.devices.filter((d) => d.storeId === selectedStoreId);

  const handleAddDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await onRegisterDevice({
      storeId: newStoreId,
      name: newName.trim(),
      type: newType,
      unitType: newUnitType,
      manufacturer: newManufacturer.trim() || 'Altimetrik ColdTech',
      capacity: 1100,
    });
    setNewName('');
  };

  const openThresholdEditor = (device: Device) => {
    setEditingDevice(device);
    setHighLimit(String(device.thresholds.high));
    setLowLimit(String(device.thresholds.low));
  };

  const saveThresholds = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDevice) return;
    await onUpdateThresholds(editingDevice.id, {
      high: Number(highLimit),
      low: Number(lowLimit),
    });
    setEditingDevice(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Store Fleet & Multi-Site Control</h2>
          <p className="text-sm text-slate-400">
            Manage retail locations, register refrigeration equipment, and calibrate alert thresholds.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedStoreId('all')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              selectedStoreId === 'all'
                ? 'bg-cyan-500 text-slate-950'
                : 'border border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-600'
            }`}
          >
            All Stores ({snapshot.stores.length})
          </button>
          {snapshot.stores.map((store) => (
            <button
              key={store.id}
              type="button"
              onClick={() => setSelectedStoreId(store.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                selectedStoreId === store.id
                  ? 'bg-cyan-500 text-slate-950'
                  : 'border border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-600'
              }`}
            >
              {store.code}
            </button>
          ))}
        </div>
      </div>

      {/* Store Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {snapshot.stores.map((store) => {
          const storeDevices = snapshot.devices.filter((d) => d.storeId === store.id);
          const storeAlarms = snapshot.alarms.filter((a) => a.storeId === store.id && !a.resolvedAt);
          return (
            <div
              key={store.id}
              onClick={() => setSelectedStoreId(store.id)}
              className={`cursor-pointer rounded-xl border p-4 transition ${
                selectedStoreId === store.id
                  ? 'border-cyan-500 bg-slate-900'
                  : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-cyan-400" />
                  <span className="text-xs font-mono text-cyan-300">{store.code}</span>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    store.open ? 'bg-emerald-500/15 text-emerald-300' : 'bg-slate-700 text-slate-300'
                  }`}
                >
                  {store.open ? 'Open' : 'After-Hours'}
                </span>
              </div>
              <h3 className="mt-2 font-semibold text-white">{store.name}</h3>
              <div className="mt-1 flex items-center gap-1 text-xs text-slate-400">
                <MapPin className="h-3.5 w-3.5" />
                {store.address}
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-slate-800 pt-2.5 text-xs">
                <span className="text-slate-300">{storeDevices.length} units</span>
                <span className={storeAlarms.length > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                  {storeAlarms.length} active alerts
                </span>
                <span className="text-cyan-300">{store.complianceScore}% IFS</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Register Device Form + Threshold Modal */}
      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleAddDevice}
          className="flex flex-col justify-between space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-5"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Plus className="h-4 w-4 text-cyan-400" />
            Register New Refrigeration Unit
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">Store Location</label>
            <select
              value={newStoreId}
              onChange={(e) => setNewStoreId(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            >
              {snapshot.stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">Unit Name</label>
            <input
              type="text"
              required
              placeholder="e.g., Produce Cold Room #4"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Equipment Type</label>
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as Device['type'])}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              >
                <option value="refrigerator">Refrigerator</option>
                <option value="freezer">Freezer</option>
                <option value="display_case">Display Case</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Unit Profile</label>
              <select
                value={newUnitType}
                onChange={(e) => setNewUnitType(e.target.value as Device['unitType'])}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              >
                <option value="full">Full</option>
                <option value="half">Half</option>
                <option value="chiller">Chiller</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">Manufacturer</label>
            <input
              type="text"
              value={newManufacturer}
              onChange={(e) => setNewManufacturer(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-lg bg-cyan-500 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
          >
            Add Unit to Fleet
          </button>
        </form>

        {/* Device Table */}
        <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">
              Registered Equipment ({filteredDevices.length})
            </h3>
            {editingDevice && (
              <form onSubmit={saveThresholds} className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-cyan-300">{editingDevice.name}:</span>
                <input
                  type="number"
                  step="0.5"
                  value={lowLimit}
                  onChange={(e) => setLowLimit(e.target.value)}
                  className="w-16 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-white"
                  aria-label="Low threshold"
                />
                <span>to</span>
                <input
                  type="number"
                  step="0.5"
                  value={highLimit}
                  onChange={(e) => setHighLimit(e.target.value)}
                  className="w-16 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-white"
                  aria-label="High threshold"
                />
                <button
                  type="submit"
                  className="rounded bg-cyan-500 px-2.5 py-1 font-semibold text-slate-950"
                >
                  Save
                </button>
              </form>
            )}
          </div>

          <div className="space-y-2.5">
            {filteredDevices.map((device) => {
              const store = snapshot.stores.find((s) => s.id === device.storeId);
              return (
                <div
                  key={device.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Thermometer className="h-4 w-4 text-cyan-400" />
                      <span className="font-medium text-white">{device.name}</span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                        {device.serialNumber}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400">
                      {store?.name} • {device.manufacturer} • {device.capacity}L ({device.type})
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <div className="text-sm font-bold text-cyan-300">
                        {device.temperature.toFixed(1)}°C
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Band {device.thresholds.low}°C .. {device.thresholds.high}°C
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openThresholdEditor(device)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 hover:border-cyan-500/50"
                    >
                      <Sliders className="h-3.5 w-3.5" />
                      Limits
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
