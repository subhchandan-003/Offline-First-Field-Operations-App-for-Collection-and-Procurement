import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { Building2, Clock, ChevronRight, MapPin, ArrowLeft, Leaf } from 'lucide-react';

export default function SetupPage() {
  const { centers, selectedCenter, selectCenter, selectShift, selectedShift } = useApp();
  const navigate = useNavigate();
  const [step, setStep] = useState(selectedCenter ? 'shift' : 'center');

  // Auto-redirect to home once both center and shift are selected
  useEffect(() => {
    if (selectedCenter && selectedShift) {
      navigate('/', { replace: true });
    }
  }, [selectedCenter, selectedShift, navigate]);

  const handleCenterSelect = (center) => {
    selectCenter(center);
    setStep('shift');
  };

  const handleShiftSelect = (shift) => {
    selectShift(shift);
  };

  const stepNumber = step === 'center' ? 1 : 2;

  const headerBlock = (
    <div style={{
      background: 'var(--primary-gradient)', padding: '32px 20px 28px', borderRadius: '0 0 24px 24px',
      color: '#fff', marginBottom: 24, textAlign: 'center',
    }}>
      <div style={{
        width: 48, height: 48, borderRadius: '50%',
        background: 'rgba(255,255,255,0.2)', backdropFilter: 'blur(8px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        margin: '0 auto 12px',
      }}>
        <Leaf size={24} color="#fff" />
      </div>
      <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>
        {step === 'center' ? 'Select Center' : 'Select Shift'}
      </h1>
      <p style={{ margin: '6px 0 0', opacity: 0.85, fontSize: 14 }}>
        {step === 'center'
          ? 'Choose your collection center for today'
          : `${selectedCenter?.name} — ${selectedCenter?.code}`}
      </p>
      {/* Step indicator */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 16 }}>
        {[1, 2].map(s => (
          <div key={s} style={{
            width: s === stepNumber ? 28 : 10, height: 6,
            borderRadius: 99, background: s === stepNumber ? '#fff' : 'rgba(255,255,255,0.35)',
            transition: 'all 0.3s var(--ease-out)',
          }} />
        ))}
      </div>
    </div>
  );

  if (step === 'center') {
    return (
      <div className="page" style={{ padding: 0 }}>
        {headerBlock}
        <div style={{ padding: '0 16px 32px' }}>
          {centers.map(center => (
            <div
              key={center._id}
              className="card tappable"
              onClick={() => handleCenterSelect(center)}
              style={{ marginBottom: 12, padding: '16px 14px' }}
            >
              <div className="flex-between">
                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                  <div style={{
                    width: 42, height: 42, borderRadius: 'var(--radius-md)',
                    background: 'var(--primary-light)', display: 'flex',
                    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                  }}>
                    <Building2 size={20} color="var(--primary)" />
                  </div>
                  <div>
                    <span className="card-title" style={{ fontSize: 15, fontWeight: 600 }}>{center.name}</span>
                    <div className="card-label" style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 3 }}>
                      <MapPin size={12} />
                      {center.code} · {center.location?.village}, {center.location?.district}
                    </div>
                  </div>
                </div>
                <ChevronRight size={20} color="var(--gray-400)" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const shifts = selectedCenter?.shifts?.length > 0 ? selectedCenter.shifts : [
    { name: 'Morning', startTime: '06:00', endTime: '14:00' },
    { name: 'Evening', startTime: '14:00', endTime: '22:00' },
  ];

  const shiftEmoji = { Morning: '🌅', Evening: '🌇', Night: '🌙' };

  return (
    <div className="page" style={{ padding: 0 }}>
      {headerBlock}
      <div style={{ padding: '0 16px 32px' }}>
        {shifts.map((shift, idx) => (
          <div
            key={idx}
            className="card tappable"
            onClick={() => handleShiftSelect(shift.name)}
            style={{ marginBottom: 12, padding: '16px 14px' }}
          >
            <div className="flex-between">
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <div style={{
                  width: 42, height: 42, borderRadius: 'var(--radius-md)',
                  background: 'var(--primary-light)', display: 'flex',
                  alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                  fontSize: 20,
                }}>
                  {shiftEmoji[shift.name] || <Clock size={20} color="var(--primary)" />}
                </div>
                <div>
                  <span className="card-title" style={{ fontSize: 15, fontWeight: 600 }}>{shift.name}</span>
                  <div className="card-label" style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 3 }}>
                    <Clock size={12} />
                    {shift.startTime} — {shift.endTime}
                  </div>
                </div>
              </div>
              <ChevronRight size={20} color="var(--gray-400)" />
            </div>
          </div>
        ))}

        <button
          className="btn btn-ghost btn-block"
          onClick={() => setStep('center')}
          style={{ marginTop: 16, gap: 6 }}
        >
          <ArrowLeft size={16} /> Change Center
        </button>
      </div>
    </div>
  );
}
