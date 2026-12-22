import { Alert, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { syncNow, useSync } from '../services/sync';
import db from '../services/storage/database';
import { listConflicts, resolveConflict, Conflict, Resolution } from '../services/storage/conflicts';
import { Job } from '../services/storage/outbox';
import { useUserStore } from '../store/userStore';
import { displayLoad } from '../utils/setEntry';
import { Colors as C } from '../constants/theme';

export default function SyncIssues() {
    const { busy, revision, pending, status } = useSync();
    const router = useRouter();
    const unit = useUserStore((s) => s.weightUnit);
    const { issues, conflicts, names } = useMemo(() => {
        const issues = db.getAllSync<Job & { attempts: number; failure: string }>(
            "SELECT * FROM pending WHERE attempts>0 AND failure!='conflict' ORDER BY seq LIMIT 5",
        );
        const conflicts = listConflicts();
        const names = new Map(
            conflicts.length
                ? db
                      .getAllSync<{ id: string; name: string }>('SELECT id,name FROM exercises')
                      .map((e) => [e.id, e.name] as const)
                : [],
        );
        return { issues, conflicts, names };
    }, [revision, pending, busy]);
    const describe = (text: string) => {
        const item = JSON.parse(text);
        if (!item) return 'Silinmiş';
        if (item.isCustom)
            return [item.name, item.archived ? 'Arşivlendi' : 'Kullanımda', item.instructions]
                .filter(Boolean)
                .join('\n');
        if (item.weightKg != null)
            return item.date + ' · ' + displayLoad(item.weightKg, unit, 2) + (unit === 'KG' ? ' kg' : ' lb');
        return [
            item.name,
            item.description,
            ...(item.exercises ?? []).map(
                (e: {
                    exerciseId: string;
                    targetSets: number;
                    targetDurationSec?: number;
                    targetRepsMin: number;
                    targetRepsMax?: number;
                    targetDistanceM?: number;
                    targetWeightKg?: number;
                }) =>
                    [
                        names.get(e.exerciseId) ?? 'Hareket',
                        e.targetSets +
                            ' × ' +
                            (e.targetDurationSec
                                ? e.targetDurationSec + ' sn'
                                : e.targetRepsMin +
                                  (e.targetRepsMax && e.targetRepsMax !== e.targetRepsMin
                                      ? '–' + e.targetRepsMax
                                      : '')),
                        e.targetDistanceM ? e.targetDistanceM + ' m' : '',
                        e.targetWeightKg
                            ? displayLoad(e.targetWeightKg, unit) + (unit === 'KG' ? ' kg' : ' lb')
                            : '',
                    ]
                        .filter(Boolean)
                        .join(' · '),
            ),
        ]
            .filter(Boolean)
            .join('\n');
    };
    const choose = (row: Conflict, action: Resolution) => {
        const perform = () => {
            if (useSync.getState().busy) {
                Alert.alert('Eşitlemenin bitmesini bekle.');
                return;
            }
            try {
                resolveConflict(row, action);
                useSync.setState((s) => ({ revision: s.revision + 1 }));
                void syncNow();
            } catch {
                Alert.alert('Bu kayıt değişti. Yeniden eşitle ve karşılaştır.');
            }
        };
        if (action === 'copy') perform();
        else
            Alert.alert('Seçilen sürüm korunsun mu?', 'Diğer sürümün içeriği kaybolabilir.', [
                { text: 'Vazgeç', style: 'cancel' },
                { text: 'Seçimi uygula', onPress: perform },
            ]);
    };
    if (!status && !issues.length && !conflicts.length) return null;
    return (
        <View style={{ gap: 10, paddingVertical: 12 }}>
            {!!status && (
                <Text style={{ color: C.ink }} accessibilityLiveRegion="polite">
                    {status}
                </Text>
            )}
            {conflicts.map((row) => (
                <View
                    key={row.kind + row.localId}
                    style={{ padding: 14, borderRadius: 16, backgroundColor: C.soft, gap: 8 }}
                >
                    <Text style={{ fontFamily: 'Outfit_700Bold', color: C.ink }}>
                        {row.kind === 'weight'
                            ? 'Aynı güne ait iki ölçüm'
                            : row.kind === 'exercise'
                              ? 'Özel hareket değişti'
                              : 'Plan değişti'}
                    </Text>
                    <Text style={{ color: C.brand }}>Bu cihaz</Text>
                    <Text style={{ color: C.ink }}>{describe(row.payload)}</Text>
                    <Text style={{ color: C.brand }}>Sunucu</Text>
                    <Text style={{ color: C.ink }}>{describe(row.remote)}</Text>
                    {(['copy', 'local', 'remote'] as const).map((action) => {
                        if (action === 'copy' && (row.payload === 'null' || row.kind !== 'template'))
                            return null;
                        if (action === 'local' && row.remote === 'null') return null;
                        return (
                            <Pressable
                                key={action}
                                accessibilityRole="button"
                                disabled={busy}
                                onPress={() => choose(row, action)}
                                style={{
                                    minHeight: 48,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    borderRadius: 14,
                                    backgroundColor: action === 'copy' ? C.brand : C.surface,
                                }}
                            >
                                <Text style={{ color: action === 'copy' ? C.surface : C.brand }}>
                                    {action === 'copy'
                                        ? row.remote === 'null'
                                            ? 'Yeni plan olarak kurtar'
                                            : 'İki planı da koru'
                                        : action === 'local'
                                          ? 'Cihazdaki seçimi uygula'
                                          : 'Sunucudaki seçimi uygula'}
                                </Text>
                            </Pressable>
                        );
                    })}
                </View>
            ))}
            {issues.map((row) => (
                <Pressable
                    key={row.seq}
                    accessibilityRole="button"
                    style={{ minHeight: 48, justifyContent: 'center' }}
                    onPress={() =>
                        row.kind === 'template' && row.operation !== 'delete'
                            ? router.push({
                                  pathname: '/template/[templateId]',
                                  params: { templateId: row.localId },
                              })
                            : void syncNow()
                    }
                >
                    <Text style={{ color: C.ink }}>
                        {{ template: 'Plan', workout: 'Seans', weight: 'Ölçüm', exercise: 'Hareket' }[row.kind]}{' '}
                        · {row.attempts} deneme · {row.failure === 'offline' ? 'Bağlantı yok' : row.failure}
                    </Text>
                    <Text style={{ color: C.brand }}>
                        {row.kind === 'template' && row.operation !== 'delete'
                            ? 'Planı incele'
                            : 'Yeniden dene'}
                    </Text>
                </Pressable>
            ))}
        </View>
    );
}
