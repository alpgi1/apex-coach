import { msg } from '../i18n/language';
import { create } from 'zustand';

type WeightUnit = 'KG' | 'LBS';
type RestDuration = 60 | 90 | 120 | 180;

interface UserStoreState {
    weightUnit: WeightUnit;
    targetRIR: number;
    name: string;
    profilePhoto: string | null;
    restTimerDuration: RestDuration;
    autoStartRestTimer: boolean;

    setWeightUnit: (unit: WeightUnit) => void;
    setTargetRIR: (rir: number) => void;
    setName: (name: string) => void;
    setProfilePhoto: (uri: string | null) => void;
    setRestTimerDuration: (duration: RestDuration) => void;
    setAutoStartRestTimer: (enabled: boolean) => void;
    reset: () => void;
}

export const useUserStore = create<UserStoreState>()((set) => ({
    weightUnit: 'KG',
    targetRIR: 2,
    name: '',
    profilePhoto: null,
    restTimerDuration: 90,
    autoStartRestTimer: true,

    setWeightUnit: (unit: WeightUnit) => set({ weightUnit: unit }),
    setTargetRIR: (rir: number) => set({ targetRIR: rir }),
    setName: (name: string) => set({ name }),
    setProfilePhoto: (uri: string | null) => set({ profilePhoto: uri }),
    setRestTimerDuration: (duration: RestDuration) => set({ restTimerDuration: duration }),
    setAutoStartRestTimer: (enabled: boolean) => set({ autoStartRestTimer: enabled }),
    reset: () =>
        set({
            name: '',
            weightUnit: 'KG',
            targetRIR: 2,
            profilePhoto: null,
            restTimerDuration: 90,
            autoStartRestTimer: true,
        }),
}));

// Restore data only. Never merge arbitrary JSON over actions in the store.
export function restoreProfile(raw: string) {
    const settings = JSON.parse(raw);
    if (!settings || typeof settings !== 'object' || Array.isArray(settings))
        throw new Error(msg('Geçersiz profil'));
    const { name, weightUnit, targetRIR, profilePhoto, restTimerDuration, autoStartRestTimer } = settings;
    useUserStore.setState({
        name: typeof name === 'string' ? name.slice(0, 80) : '',
        weightUnit: weightUnit === 'LBS' ? 'LBS' : 'KG',
        targetRIR: Number.isInteger(targetRIR) && targetRIR >= 0 && targetRIR <= 5 ? targetRIR : 2,
        profilePhoto:
            typeof profilePhoto === 'string' && /^(file|content|blob):/.test(profilePhoto)
                ? profilePhoto
                : null,
        restTimerDuration: [60, 90, 120, 180].includes(restTimerDuration) ? restTimerDuration : 90,
        autoStartRestTimer: autoStartRestTimer !== false,
    });
}
