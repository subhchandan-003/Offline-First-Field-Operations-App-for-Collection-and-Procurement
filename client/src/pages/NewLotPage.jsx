import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { v4 as uuidv4 } from 'uuid';
import {
  saveLotLocal, saveFarmerLocal, addOutboxEvent,
  searchFarmersLocal, saveAttachmentLocal
} from '../db/indexedDB';
import {
  User, Search, Plus, Package, Droplets, CheckCircle, XCircle,
  Camera, Receipt, ChevronLeft, ChevronRight, Save, AlertTriangle,
  ImagePlus, Trash2
} from 'lucide-react';

const WIZARD_STEPS = ['Farmer', 'Lot', 'Quality', 'Evidence', 'Receipt'];

export default function NewLotPage() {
  const navigate = useNavigate();
  const { selectedCenter, selectedShift, user, deviceId, skus, checklist, rateCard, addToast, setPendingSyncCount } = useApp();
  const [step, setStep] = useState(0);
  const fileInputRef = useRef(null);
  const samplePhotoRef = useRef(null);

  // Farmer state
  const [farmerSearch, setFarmerSearch] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [selectedFarmer, setSelectedFarmer] = useState(null);
  const [newFarmer, setNewFarmer] = useState({ name: '', phone: '', village: '', localId: '' });
  const [showNewFarmer, setShowNewFarmer] = useState(false);

  // Lot state
  const [lotData, setLotData] = useState({
    skuId: '', skuName: '', intakeType: 'grain',
    weight: '', numberOfBags: '1', grade: 'ungraded'
  });

  // Quality state
  const [moisture, setMoisture] = useState('');
  const [checklistAnswers, setChecklistAnswers] = useState({});
  const [holdReason, setHoldReason] = useState('');

  // Evidence state
  const [photos, setPhotos] = useState({ lot_tag: null, receipt: null, grain_sample: null });

  // Pricing state
  const [ratePerUnit, setRatePerUnit] = useState('');
  const [saving, setSaving] = useState(false);

  // Generate IDs
  const lotIdRef = useRef(
    `${selectedCenter?.code || 'XX'}-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${uuidv4().slice(0, 6).toUpperCase()}`
  );

  // Farmer search
  const handleFarmerSearch = async (query) => {
    setFarmerSearch(query);
    if (query.length >= 2) {
      const results = await searchFarmersLocal(query);
      setSearchResults(results);
    } else {
      setSearchResults([]);
    }
  };

  const handleCreateFarmer = async () => {
    if (!newFarmer.name) return;
    const farmerId = `F-${selectedCenter?.code || 'XX'}-${Date.now().toString(36).toUpperCase()}`;
    const farmer = {
      farmerId,
      name: newFarmer.name,
      phone: newFarmer.phone,
      village: newFarmer.village,
      localId: newFarmer.localId,
      centerTags: [selectedCenter?._id],
      createdByDevice: deviceId,
      createdAt: new Date().toISOString()
    };
    await saveFarmerLocal(farmer);
    setSelectedFarmer(farmer);
    setShowNewFarmer(false);
    addToast('Farmer created locally', 'success');
  };

  // SKU selection
  const handleSkuSelect = (sku) => {
    setLotData(prev => ({
      ...prev,
      skuId: sku._id || sku.code,
      skuName: sku.name,
      intakeType: sku.category || 'grain'
    }));

    // Auto-fill rate from rate card
    if (rateCard?.rates) {
      const rate = rateCard.rates.find(r => r.skuCode === sku.code || r.skuId === (sku._id || sku.code));
      if (rate) setRatePerUnit(String(rate.ratePerUnit));
    } else if (sku.defaultRate) {
      setRatePerUnit(String(sku.defaultRate));
    }
  };

  // Moisture check
  const getMoistureRange = () => {
    const sku = skus.find(s => s.code === lotData.skuName?.split(' ')[0] || s._id === lotData.skuId);
    return sku?.moistureRange || { min: 0, max: 14 };
  };

  const isMoistureInRange = () => {
    if (!moisture) return null;
    const range = getMoistureRange();
    return parseFloat(moisture) >= range.min && parseFloat(moisture) <= range.max;
  };

  // Checklist
  const getChecklistItems = () => {
    return checklist?.items || [
      { id: 'dryness', label: 'Is the grain adequately dry?', critical: true },
      { id: 'cleanliness', label: 'Is the lot free from foreign matter?', critical: true },
      { id: 'contamination', label: 'No visible contamination or pest damage?', critical: true },
      { id: 'bag_condition', label: 'Storage bags in good condition?', critical: false },
      { id: 'odor', label: 'Free from unusual odor?', critical: false },
      { id: 'color', label: 'Color consistent with expected quality?', critical: false }
    ];
  };

  const isHoldRecommended = () => {
    const items = getChecklistItems();
    return items.some(item => item.critical && checklistAnswers[item.id] === false);
  };

  // Photo capture
  const capturePhoto = (type) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.capture = 'environment';
    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = () => {
        setPhotos(prev => ({
          ...prev,
          [type]: {
            dataUrl: reader.result,
            blob: file,
            filename: file.name,
            mimeType: file.type,
            size: file.size
          }
        }));
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  // Compute total
  const computeTotal = () => {
    const weight = parseFloat(lotData.weight) || 0;
    const rate = parseFloat(ratePerUnit) || 0;
    const gradeMultiplier = lotData.grade === 'A' ? 1.0 : lotData.grade === 'B' ? 0.95 : lotData.grade === 'C' ? 0.90 : lotData.grade === 'D' ? 0.80 : 1.0;
    return (weight * rate * gradeMultiplier).toFixed(2);
  };

  // Validation per step
  const canProceed = () => {
    switch (step) {
      case 0: return !!selectedFarmer;
      case 1: return lotData.skuId && parseFloat(lotData.weight) > 0;
      case 2: return moisture !== '';
      case 3: return true; // Photos optional
      case 4: return parseFloat(ratePerUnit) > 0;
      default: return true;
    }
  };

  // Save lot
  const handleSave = async () => {
    setSaving(true);
    try {
      const receiptNumber = `RCP-${lotIdRef.current}`;
      const holdRecommended = isHoldRecommended();

      const lot = {
        lotId: lotIdRef.current,
        farmerId: selectedFarmer.farmerId,
        farmerName: selectedFarmer.name,
        centerId: selectedCenter?._id,
        centerCode: selectedCenter?.code,
        skuId: lotData.skuId,
        skuName: lotData.skuName,
        intakeType: lotData.intakeType,
        shift: selectedShift,
        weight: parseFloat(lotData.weight),
        numberOfBags: parseInt(lotData.numberOfBags) || 1,
        grade: lotData.grade,
        moisture: parseFloat(moisture),
        moistureInRange: isMoistureInRange(),
        checklistResults: getChecklistItems().map(item => ({
          item: item.id,
          answer: checklistAnswers[item.id] ?? null,
          label: item.label
        })),
        holdRecommended,
        holdReasonCode: holdRecommended ? (holdReason || 'checklist_failure') : null,
        ratePerUnit: parseFloat(ratePerUnit),
        totalValue: parseFloat(computeTotal()),
        receiptNumber,
        rateCardVersion: rateCard?.version || '1.0',
        status: holdRecommended ? 'hold_recommended' : 'created',
        syncStatus: 'queued',
        evidencePending: !photos.lot_tag,
        createdBy: user?._id,
        deviceId,
        createdAt: new Date().toISOString(),
        clientCreatedAt: new Date().toISOString()
      };

      // Save lot locally
      await saveLotLocal(lot);

      // Save attachments locally
      for (const [type, photo] of Object.entries(photos)) {
        if (!photo) continue;
        const attachmentId = `att-${uuidv4().slice(0, 8)}`;
        await saveAttachmentLocal({
          attachmentId,
          lotId: lot.lotId,
          type,
          filename: photo.filename,
          mimeType: photo.mimeType,
          size: photo.size,
          blob: photo.blob,
          dataUrl: photo.dataUrl,
          uploadStatus: 'pending'
        });
      }

      // Create outbox events
      // LOT_CREATED
      await addOutboxEvent({
        eventId: `evt-${uuidv4().slice(0, 8)}`,
        lotId: lot.lotId,
        eventType: 'LOT_CREATED',
        payload: {
          farmer: selectedFarmer,
          farmerId: selectedFarmer.farmerId,
          centerId: lot.centerId,
          skuId: lot.skuId,
          skuName: lot.skuName,
          intakeType: lot.intakeType,
          shift: lot.shift,
          weight: lot.weight,
          numberOfBags: lot.numberOfBags,
          grade: lot.grade
        }
      });

      // QUALITY_CAPTURED
      await addOutboxEvent({
        eventId: `evt-${uuidv4().slice(0, 8)}`,
        lotId: lot.lotId,
        eventType: 'QUALITY_CAPTURED',
        payload: {
          moisture: lot.moisture,
          moistureInRange: lot.moistureInRange,
          checklistResults: lot.checklistResults,
          holdRecommended: lot.holdRecommended,
          holdReasonCode: lot.holdReasonCode
        }
      });

      // EVIDENCE_ATTACHED (for each photo)
      for (const [type, photo] of Object.entries(photos)) {
        if (!photo) continue;
        await addOutboxEvent({
          eventId: `evt-${uuidv4().slice(0, 8)}`,
          lotId: lot.lotId,
          eventType: 'EVIDENCE_ATTACHED',
          payload: {
            attachmentId: `att-${uuidv4().slice(0, 8)}`,
            type,
            filename: photo.filename,
            mimeType: photo.mimeType
          }
        });
      }

      // LOT_FINALIZED
      await addOutboxEvent({
        eventId: `evt-${uuidv4().slice(0, 8)}`,
        lotId: lot.lotId,
        eventType: 'LOT_FINALIZED',
        payload: {
          ratePerUnit: lot.ratePerUnit,
          totalValue: lot.totalValue,
          receiptNumber: lot.receiptNumber,
          rateCardVersion: lot.rateCardVersion
        }
      });

      addToast('Lot saved and queued for sync', 'success');
      navigate(`/lots/${lot.lotId}`);
    } catch (err) {
      console.error('Save lot error:', err);
      addToast('Failed to save lot', 'error');
    } finally {
      setSaving(false);
    }
  };

  // Render step content
  const renderStep = () => {
    switch (step) {
      case 0: return renderFarmerStep();
      case 1: return renderLotStep();
      case 2: return renderQualityStep();
      case 3: return renderEvidenceStep();
      case 4: return renderReceiptStep();
      default: return null;
    }
  };

  const renderFarmerStep = () => (
    <div className="page">
      <div className="section-title">Farmer Lookup</div>

      {selectedFarmer ? (
        <div className="card" style={{ borderColor: 'var(--success)', background: 'var(--success-light)' }}>
          <div className="flex-between">
            <div>
              <div className="card-title">{selectedFarmer.name}</div>
              <div className="form-help">
                ID: {selectedFarmer.farmerId}
                {selectedFarmer.phone && ` • ${selectedFarmer.phone}`}
                {selectedFarmer.village && ` • ${selectedFarmer.village}`}
              </div>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => setSelectedFarmer(null)}>Change</button>
          </div>
        </div>
      ) : (
        <>
          <div className="search-bar">
            <Search className="search-icon" size={20} />
            <input
              type="text"
              placeholder="Search by name, phone, or ID..."
              value={farmerSearch}
              onChange={(e) => handleFarmerSearch(e.target.value)}
            />
          </div>

          {searchResults.map(farmer => (
            <div
              key={farmer.farmerId}
              className="list-item"
              onClick={() => { setSelectedFarmer(farmer); setSearchResults([]); setFarmerSearch(''); }}
            >
              <User size={20} color="var(--primary)" />
              <div className="list-item-content">
                <div className="list-item-title">{farmer.name}</div>
                <div className="list-item-subtitle">{farmer.farmerId} {farmer.phone && `• ${farmer.phone}`}</div>
              </div>
            </div>
          ))}

          {farmerSearch.length >= 2 && searchResults.length === 0 && !showNewFarmer && (
            <div className="empty-state" style={{ padding: 20 }}>
              <p>No farmer found</p>
              <button className="btn btn-primary btn-sm" onClick={() => setShowNewFarmer(true)}>
                <Plus size={16} /> Create New Farmer
              </button>
            </div>
          )}

          {showNewFarmer && (
            <div className="card">
              <div className="card-title mb-8">New Farmer</div>
              <div className="form-group">
                <label className="form-label">Name *</label>
                <input className="form-input" value={newFarmer.name} onChange={e => setNewFarmer(p => ({ ...p, name: e.target.value }))} placeholder="Farmer name" />
              </div>
              <div className="form-group">
                <label className="form-label">Phone</label>
                <input className="form-input" type="tel" value={newFarmer.phone} onChange={e => setNewFarmer(p => ({ ...p, phone: e.target.value }))} placeholder="Phone number" />
              </div>
              <div className="form-group">
                <label className="form-label">Village</label>
                <input className="form-input" value={newFarmer.village} onChange={e => setNewFarmer(p => ({ ...p, village: e.target.value }))} placeholder="Village" />
              </div>
              <div className="form-group">
                <label className="form-label">Local ID</label>
                <input className="form-input" value={newFarmer.localId} onChange={e => setNewFarmer(p => ({ ...p, localId: e.target.value }))} placeholder="Local ID (optional)" />
              </div>
              <div className="flex gap-8">
                <button className="btn btn-ghost btn-sm" onClick={() => setShowNewFarmer(false)}>Cancel</button>
                <button className="btn btn-primary btn-sm" onClick={handleCreateFarmer} disabled={!newFarmer.name}>
                  <Plus size={14} /> Create
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );

  const renderLotStep = () => (
    <div className="page">
      <div className="section-title">Lot Details</div>

      <div className="card" style={{
        background: 'linear-gradient(135deg, var(--primary-light), #f0fdfa)',
        border: '1px solid rgba(15,118,110,0.12)', padding: '12px 16px',
      }}>
        <div className="form-help" style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 2 }}>Lot ID</div>
        <div style={{ fontSize: 16, fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--primary-dark)', letterSpacing: '0.04em' }}>{lotIdRef.current}</div>
      </div>

      <div className="form-group">
        <label className="form-label">Select SKU *</label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {skus.map(sku => (
            <button
              key={sku._id || sku.code}
              className={`filter-chip ${lotData.skuId === (sku._id || sku.code) ? 'active' : ''}`}
              onClick={() => handleSkuSelect(sku)}
            >
              {sku.name}
            </button>
          ))}
        </div>
      </div>

      <div className="form-group">
        <label className="form-label">Weight (kg) *</label>
        <input
          className="form-input lg"
          type="number"
          inputMode="decimal"
          value={lotData.weight}
          onChange={e => setLotData(p => ({ ...p, weight: e.target.value }))}
          placeholder="0.00"
        />
      </div>

      <div className="form-group">
        <label className="form-label">Number of Bags</label>
        <input
          className="form-input"
          type="number"
          inputMode="numeric"
          value={lotData.numberOfBags}
          onChange={e => setLotData(p => ({ ...p, numberOfBags: e.target.value }))}
        />
      </div>

      <div className="form-group">
        <label className="form-label">Grade</label>
        <div style={{ display: 'flex', gap: 8 }}>
          {['A', 'B', 'C', 'D', 'ungraded'].map(g => (
            <button
              key={g}
              className={`filter-chip ${lotData.grade === g ? 'active' : ''}`}
              onClick={() => setLotData(p => ({ ...p, grade: g }))}
            >
              {g === 'ungraded' ? 'Ungraded' : `Grade ${g}`}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const renderQualityStep = () => {
    const moistureRange = getMoistureRange();
    const inRange = isMoistureInRange();
    const holdRec = isHoldRecommended();

    return (
      <div className="page">
        <div className="section-title">Quality Intake Checks</div>

        {/* Moisture */}
        <div className="form-group">
          <label className="form-label">Moisture Reading (%) *</label>
          <input
            className={`form-input lg ${moisture && !inRange ? 'error' : ''}`}
            type="number"
            inputMode="decimal"
            step="0.1"
            value={moisture}
            onChange={e => setMoisture(e.target.value)}
            placeholder="0.0"
          />
          {moisture && (
            <div className="moisture-indicator">
              <div className="moisture-bar">
                <div
                  className={`moisture-fill ${inRange ? 'in-range' : 'out-of-range'}`}
                  style={{ width: `${Math.min((parseFloat(moisture) / (moistureRange.max * 1.5)) * 100, 100)}%` }}
                />
              </div>
              <span className="moisture-label" style={{ color: inRange ? 'var(--success)' : 'var(--danger)' }}>
                {inRange ? '✓ In Range' : '✗ Out of Range'}
              </span>
            </div>
          )}
          <div className="form-help">Acceptable: {moistureRange.min}% – {moistureRange.max}%</div>
        </div>

        {/* Checklist */}
        <div className="section-title mt-16">Intake Checklist</div>
        {getChecklistItems().map(item => (
          <div
            key={item.id}
            className={`checklist-item ${checklistAnswers[item.id] === true ? 'passed' : checklistAnswers[item.id] === false ? 'failed' : ''}`}
          >
            <div className="checklist-icon">
              {checklistAnswers[item.id] === true ? <CheckCircle size={18} /> :
                checklistAnswers[item.id] === false ? <XCircle size={18} /> :
                  <Package size={18} />
              }
            </div>
            <div className="checklist-label">
              {item.label}
              {item.critical && <span style={{ color: 'var(--danger)', fontSize: 11, marginLeft: 4 }}>CRITICAL</span>}
            </div>
            <div className="checklist-actions">
              <button
                className={`checklist-btn yes ${checklistAnswers[item.id] === true ? 'selected' : ''}`}
                onClick={() => setChecklistAnswers(p => ({ ...p, [item.id]: true }))}
              >✓</button>
              <button
                className={`checklist-btn no ${checklistAnswers[item.id] === false ? 'selected' : ''}`}
                onClick={() => setChecklistAnswers(p => ({ ...p, [item.id]: false }))}
              >✗</button>
            </div>
          </div>
        ))}

        {holdRec && (
          <div className="alert error mt-16">
            <AlertTriangle size={16} />
            <div>
              <strong>Hold Recommended</strong>
              <div style={{ fontSize: 12, marginTop: 4 }}>One or more critical checks failed. Please provide a reason.</div>
            </div>
          </div>
        )}

        {holdRec && (
          <div className="form-group mt-8">
            <label className="form-label">Hold Reason</label>
            <select className="form-select" value={holdReason} onChange={e => setHoldReason(e.target.value)}>
              <option value="">Select reason...</option>
              <option value="moisture_high">Moisture Too High</option>
              <option value="contamination">Contamination Detected</option>
              <option value="foreign_matter">Foreign Matter Found</option>
              <option value="pest_damage">Pest Damage</option>
              <option value="bag_damaged">Bag Damaged</option>
              <option value="other">Other</option>
            </select>
          </div>
        )}
      </div>
    );
  };

  const renderEvidenceStep = () => (
    <div className="page">
      <div className="section-title">Photo Evidence</div>

      {/* Lot Tag Photo */}
      <div className="form-group">
        <label className="form-label">Lot Tag Photo</label>
        {photos.lot_tag ? (
          <div style={{ position: 'relative', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
            <img src={photos.lot_tag.dataUrl} alt="Lot tag" style={{ width: '100%', borderRadius: 'var(--radius-md)', display: 'block' }} />
            <button
              className="btn btn-sm"
              style={{ position: 'absolute', top: 8, right: 8, background: 'rgba(0,0,0,0.6)', color: '#fff', borderRadius: 'var(--radius-full)', width: 32, height: 32, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              onClick={() => setPhotos(p => ({ ...p, lot_tag: null }))}
            ><Trash2 size={14} /></button>
          </div>
        ) : (
          <div className="photo-capture" onClick={() => capturePhoto('lot_tag')} style={{ borderRadius: 'var(--radius-md)', padding: '28px 16px' }}>
            <ImagePlus size={28} color="var(--gray-400)" />
            <span style={{ fontSize: 13, color: 'var(--gray-500)' }}>Tap to capture lot tag photo</span>
          </div>
        )}
      </div>

      {/* Receipt Photo */}
      <div className="form-group">
        <label className="form-label">Receipt Photo</label>
        {photos.receipt ? (
          <div style={{ position: 'relative', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
            <img src={photos.receipt.dataUrl} alt="Receipt" style={{ width: '100%', borderRadius: 'var(--radius-md)', display: 'block' }} />
            <button
              className="btn btn-sm"
              style={{ position: 'absolute', top: 8, right: 8, background: 'rgba(0,0,0,0.6)', color: '#fff', borderRadius: 'var(--radius-full)', width: 32, height: 32, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              onClick={() => setPhotos(p => ({ ...p, receipt: null }))}
            ><Trash2 size={14} /></button>
          </div>
        ) : (
          <div className="photo-capture" onClick={() => capturePhoto('receipt')} style={{ borderRadius: 'var(--radius-md)', padding: '28px 16px' }}>
            <ImagePlus size={28} color="var(--gray-400)" />
            <span style={{ fontSize: 13, color: 'var(--gray-500)' }}>Tap to capture receipt photo</span>
          </div>
        )}
      </div>

      {/* Grain Sample (optional) */}
      <div className="form-group">
        <label className="form-label">Grain Sample Photo (Optional)</label>
        {photos.grain_sample ? (
          <div style={{ position: 'relative', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
            <img src={photos.grain_sample.dataUrl} alt="Sample" style={{ width: '100%', borderRadius: 'var(--radius-md)', display: 'block' }} />
            <button
              className="btn btn-sm"
              style={{ position: 'absolute', top: 8, right: 8, background: 'rgba(0,0,0,0.6)', color: '#fff', borderRadius: 'var(--radius-full)', width: 32, height: 32, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              onClick={() => setPhotos(p => ({ ...p, grain_sample: null }))}
            ><Trash2 size={14} /></button>
          </div>
        ) : (
          <div className="photo-capture" onClick={() => capturePhoto('grain_sample')} style={{ borderRadius: 'var(--radius-md)', padding: '28px 16px' }}>
            <ImagePlus size={28} color="var(--gray-400)" />
            <span style={{ fontSize: 13, color: 'var(--gray-500)' }}>Tap to capture sample photo</span>
          </div>
        )}
      </div>

      {isHoldRecommended() && !photos.lot_tag && (
        <div className="alert warning">
          <AlertTriangle size={16} />
          <span>Photo evidence is required for lots with hold recommendations.</span>
        </div>
      )}
    </div>
  );

  const renderReceiptStep = () => {
    const total = computeTotal();
    return (
      <div className="page">
        <div className="section-title">Pricing & Receipt</div>

        <div className="form-group">
          <label className="form-label">Rate per Unit (₹/{skus.find(s => s._id === lotData.skuId)?.unit || 'kg'})</label>
          <input
            className="form-input lg"
            type="number"
            inputMode="decimal"
            value={ratePerUnit}
            onChange={e => setRatePerUnit(e.target.value)}
            placeholder="0.00"
          />
          {rateCard && <div className="form-help">From rate card v{rateCard.version || '1.0'}</div>}
        </div>

        {/* Receipt Summary */}
        <div className="receipt-box mt-16" style={{ borderRadius: 'var(--radius-lg)', border: '2px dashed var(--gray-200)', padding: '20px 16px' }}>
          <div style={{ textAlign: 'center', marginBottom: 16 }}>
            <div style={{ fontSize: 10, color: 'var(--gray-500)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 4 }}>Digital Receipt</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 15, fontWeight: 700, color: 'var(--primary-dark)' }}>RCP-{lotIdRef.current}</div>
          </div>
          <div className="receipt-row">
            <span className="receipt-label">Farmer</span>
            <span className="receipt-value">{selectedFarmer?.name}</span>
          </div>
          <div className="receipt-row">
            <span className="receipt-label">SKU</span>
            <span className="receipt-value">{lotData.skuName}</span>
          </div>
          <div className="receipt-row">
            <span className="receipt-label">Weight</span>
            <span className="receipt-value">{lotData.weight} kg</span>
          </div>
          <div className="receipt-row">
            <span className="receipt-label">Bags</span>
            <span className="receipt-value">{lotData.numberOfBags}</span>
          </div>
          <div className="receipt-row">
            <span className="receipt-label">Grade</span>
            <span className="receipt-value">{lotData.grade === 'ungraded' ? 'Ungraded' : `Grade ${lotData.grade}`}</span>
          </div>
          <div className="receipt-row">
            <span className="receipt-label">Moisture</span>
            <span className="receipt-value">{moisture}%</span>
          </div>
          <div className="receipt-row">
            <span className="receipt-label">Rate</span>
            <span className="receipt-value">₹{parseFloat(ratePerUnit).toLocaleString()}/unit</span>
          </div>
          {lotData.grade !== 'A' && lotData.grade !== 'ungraded' && (
            <div className="receipt-row">
              <span className="receipt-label">Grade Adj.</span>
              <span className="receipt-value">{lotData.grade === 'B' ? '95%' : lotData.grade === 'C' ? '90%' : '80%'}</span>
            </div>
          )}
          <div className="receipt-row total">
            <span className="receipt-label">Total Value</span>
            <span className="receipt-value">₹{parseFloat(total).toLocaleString()}</span>
          </div>
        </div>

        {isHoldRecommended() && (
          <div className="alert warning mt-16">
            <AlertTriangle size={16} />
            <span>This lot has a hold recommendation. Payout may be delayed pending review.</span>
          </div>
        )}
      </div>
    );
  };

  const stepIcons = [User, Package, Droplets, Camera, Receipt];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Wizard Progress */}
      <div style={{
        background: 'var(--surface-card)', borderBottom: '1px solid var(--gray-100)',
        padding: '14px 16px 10px', position: 'sticky', top: 0, zIndex: 10,
      }}>
        {/* Step dots with connecting line */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0, marginBottom: 8 }}>
          {WIZARD_STEPS.map((s, i) => {
            const StepIcon = stepIcons[i];
            const isActive = i === step;
            const isDone = i < step;
            return (
              <div key={s} style={{ display: 'flex', alignItems: 'center' }}>
                <div style={{
                  width: isActive ? 34 : 28, height: isActive ? 34 : 28,
                  borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: isDone ? 'var(--primary)' : isActive ? 'var(--primary-gradient)' : 'var(--gray-100)',
                  color: isDone || isActive ? '#fff' : 'var(--gray-400)',
                  transition: 'all 0.3s var(--ease-out)',
                  boxShadow: isActive ? 'var(--primary-glow)' : 'none',
                  fontSize: 12, fontWeight: 700,
                }}>
                  {isDone ? <CheckCircle size={14} /> : <StepIcon size={isActive ? 16 : 13} />}
                </div>
                {i < WIZARD_STEPS.length - 1 && (
                  <div style={{
                    width: 28, height: 2, background: isDone ? 'var(--primary)' : 'var(--gray-200)',
                    transition: 'background 0.3s',
                  }} />
                )}
              </div>
            );
          })}
        </div>
        <div style={{
          textAlign: 'center', fontSize: 13, fontWeight: 600,
          color: 'var(--gray-600)', letterSpacing: '0.02em',
        }}>
          {WIZARD_STEPS[step]}
          <span style={{ color: 'var(--gray-400)', fontWeight: 400, marginLeft: 6, fontSize: 12 }}>
            {step + 1}/{WIZARD_STEPS.length}
          </span>
        </div>
      </div>

      {/* Step Content */}
      <div style={{ flex: 1, overflow: 'auto' }}>
        {renderStep()}
      </div>

      {/* Footer Navigation */}
      <div className="wizard-footer" style={{
        background: 'var(--surface-card)', borderTop: '1px solid var(--gray-100)',
        padding: '12px 16px', display: 'flex', gap: 10,
        boxShadow: '0 -2px 10px rgba(0,0,0,0.05)',
      }}>
        {step > 0 ? (
          <button className="btn btn-outline" style={{ flex: 1, fontSize: 14 }} onClick={() => setStep(s => s - 1)}>
            <ChevronLeft size={16} /> Back
          </button>
        ) : (
          <button className="btn btn-ghost" style={{ flex: 1, fontSize: 14 }} onClick={() => navigate('/')}>
            Cancel
          </button>
        )}

        {step < WIZARD_STEPS.length - 1 ? (
          <button
            className="btn btn-primary"
            style={{ flex: 2, fontSize: 15, fontWeight: 600 }}
            onClick={() => setStep(s => s + 1)}
            disabled={!canProceed()}
          >
            Next <ChevronRight size={16} />
          </button>
        ) : (
          <button
            className="btn btn-success"
            style={{ flex: 2, fontSize: 15, fontWeight: 600 }}
            onClick={handleSave}
            disabled={saving || !canProceed()}
          >
            <Save size={16} />
            {saving ? 'Saving…' : 'Save & Queue'}
          </button>
        )}
      </div>
    </div>
  );
}
