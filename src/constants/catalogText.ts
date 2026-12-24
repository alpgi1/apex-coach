import { getLanguage } from '../i18n/language';
import type { EquipmentType, LoadPattern, MuscleGroup, SpecificMuscle } from '../types/exercise.types';
import type { MeasureKind } from '../types/workout.types';

// Screen copy only. Guide content is versioned separately by exact exercise ID.
const tr = {
    detail: {
        title: 'Hareket detayı',
        back: 'Geri',
        favorite: 'Favorilere ekle',
        unfavorite: 'Favorilerden çıkar',
        missing: 'Hareket bulunamadı.',
        readError: 'Hareket okunamadı.',
        saveError: 'Kaydedilemedi. İşlemi tekrar deneyebilirsin.',
        stale: 'Hareket değişti. Son sürümü açıp tekrar dene.',
        retry: 'Tekrar dene',
        reload: 'İçeriği yeniden yükle',
        custom: 'Kişisel',
        archived: 'Arşivde',
        removed: 'Katalogdan kaldırıldı · geçmiş kayıtların korunur',
        logging: 'Nasıl kaydedilir?',
        primary: 'Ana kaslar',
        secondary: 'Yardımcı kaslar',
        note: 'Kendi notun',
        noNote: 'Henüz not eklemedin.',
        guide: 'Hareket rehberi',
        reported: 'Bildirimin kaydedildi. Bu sürümün rehberi gizlendi.',
        noGuide: 'Bu hareket için yerel yönerge bulunamadı.',
        guideVersion: (version: number) => `Yerel rehber · v${version} · Uzman incelemesi bekliyor`,
        edit: 'Düzenle',
        archive: 'Arşivle',
        restore: 'Arşivden çıkar',
        keepHistory: 'Arşivlenen hareketler eski plan ve kayıtlarda kalır.',
        cancel: 'Vazgeç',
        report: 'İçerik sorunu bildir',
        reportHint:
            'Sorunlu bölümü seç. Hareket kimliği, sürüm ve seçimin hesabınla gönderilmek üzere kaydedilir.',
    },
    reasons: { guide: 'Yönerge', measurement: 'Ölçüm', media: 'Görsel', missing: 'Eksik içerik' },
    empty: {
        title: 'Hareket bulunamadı',
        search: 'Türkçe veya İngilizce adını dene ya da filtreleri temizle.',
        favorites: 'Favorilerin henüz boş. Sık kullandığın hareketin yanındaki yıldıza dokun.',
        recent: 'Antrenman kaydettiğinde kullandığın hareketler burada görünür.',
        custom: 'Kendi hareketini oluşturup ölçüm biçimini seçebilirsin.',
        archive: 'Arşivlediğin ve katalogdan kaldırılan hareketler burada görünür.',
        clear: 'Tüm hareketleri göster',
        create: 'Kişisel hareket oluştur',
    },
    modes: {
        strength: 'Yük ve tekrar',
        body: 'Vücut ağırlığı ve tekrar',
        timed: 'Süre',
        carry: 'Yük ve mesafe',
        cardio: 'Kardiyo',
        assisted: 'Destek ve tekrar',
    } satisfies Record<MeasureKind, string>,
    patterns: {
        standard: 'Standart',
        single: 'Tek dambıl',
        paired: 'İki dambıl',
        sides: 'Sağ ve sol ayrı',
        pairedSides: 'İki dambıl, sağ ve sol ayrı',
        alternating: 'Dönüşümlü',
    } satisfies Record<LoadPattern, string>,
    hints: {
        timed: 'Dakika ve saniyeyi gir.',
        cardio: 'Süreyi gir. Mesafeyi biliyorsan ekle.',
        body: 'Tekrarları say. Kendi kilonu yük alanına ekleme.',
        paired: 'El başına veya toplam yükü seç.',
        strength: 'Kullandığın dış yükü gir.',
        assisted: 'Makinenin sağladığı desteği gir.',
        carry: 'Taşınan yükü ve mesafeyi kaydet.',
    } satisfies Record<MeasureKind | 'paired', string>,
    groups: {
        CHEST: 'Göğüs',
        BACK: 'Sırt',
        LEGS: 'Bacak',
        SHOULDERS: 'Omuz',
        ARMS: 'Kol',
        CORE: 'Merkez',
        FULL_BODY: 'Tüm vücut',
    } satisfies Record<MuscleGroup, string>,
    equipment: {
        DUMBBELL: 'Dambıl',
        BARBELL: 'Bar',
        BODYWEIGHT: 'Vücut ağırlığı',
        MACHINE: 'Makine',
        CABLE: 'Kablo',
        SMITH_MACHINE: 'Smith makinesi',
        KETTLEBELL: 'Kettlebell',
        OTHER: 'Diğer',
    } satisfies Record<EquipmentType, string>,
    muscles: {
        ABDUCTORS: 'Kalça dışı',
        ADDUCTORS: 'İç bacak',
        CHEST: 'Göğüs',
        SHOULDERS: 'Omuz',
        UPPER_CHEST: 'Üst göğüs',
        MIDDLE_CHEST: 'Orta göğüs',
        LOWER_CHEST: 'Alt göğüs',
        LATS: 'Kanat',
        RHOMBOIDS: 'Kürek kemikleri arası',
        TRAPS: 'Trapez',
        LOWER_BACK: 'Bel',
        QUADS: 'Ön bacak',
        HAMSTRINGS: 'Arka bacak',
        GLUTES: 'Kalça',
        CALVES: 'Baldır',
        HIP_FLEXORS: 'Kalça fleksörleri',
        FRONT_DELTS: 'Ön omuz',
        SIDE_DELTS: 'Yan omuz',
        REAR_DELTS: 'Arka omuz',
        BICEPS: 'Biseps',
        TRICEPS: 'Arka kol',
        FOREARMS: 'Ön kol',
        ABS: 'Karın',
        OBLIQUES: 'Yan karın',
    } satisfies Record<SpecificMuscle, string>,
};

// The concrete Turkish shape rejects both missing and extra English keys in tsc.
const en = {
    detail: {
        title: 'Exercise details',
        back: 'Back',
        favorite: 'Add to favorites',
        unfavorite: 'Remove from favorites',
        missing: 'Exercise not found.',
        readError: 'Could not load this exercise.',
        saveError: 'Could not save your changes. Please try again.',
        stale: 'This exercise has changed. Open the latest version and try again.',
        retry: 'Try again',
        reload: 'Reload content',
        custom: 'Custom',
        archived: 'Archived',
        removed: 'Removed from the catalog · Your history is preserved',
        logging: 'How to log this exercise',
        primary: 'Primary muscles',
        secondary: 'Secondary muscles',
        note: 'Your note',
        noNote: 'You haven’t added a note yet.',
        guide: 'Exercise guide',
        reported: 'Your report has been saved. This version of the guide is hidden.',
        noGuide: 'No offline instructions are available for this exercise.',
        guideVersion: (version: number) => `Offline guide · v${version} · Awaiting expert review`,
        edit: 'Edit',
        archive: 'Archive',
        restore: 'Unarchive',
        keepHistory: 'Archived exercises remain in existing plans and workout history.',
        cancel: 'Cancel',
        report: 'Report an issue',
        reportHint:
            'Select the issue. The exercise ID, version and your selection will be saved for submission with your account.',
    },
    reasons: { guide: 'Instructions', measurement: 'Measurement', media: 'Image', missing: 'Missing content' },
    empty: {
        title: 'No exercises found',
        search: 'Try the Turkish or English name, or clear your filters.',
        favorites: 'No favorites yet. Tap the star next to an exercise you use often.',
        recent: 'Exercises appear here after you save a workout.',
        custom: 'Create an exercise and choose how to track it.',
        archive: 'Archived exercises and exercises removed from the catalog appear here.',
        clear: 'Show all exercises',
        create: 'Create a custom exercise',
    },
    modes: {
        strength: 'Weight and reps',
        body: 'Bodyweight and reps',
        timed: 'Duration',
        carry: 'Load and distance',
        cardio: 'Cardio',
        assisted: 'Assistance and reps',
    },
    patterns: {
        standard: 'Standard',
        single: 'One dumbbell',
        paired: 'Two dumbbells',
        sides: 'Each side separately',
        pairedSides: 'Two dumbbells, each side separately',
        alternating: 'Alternating',
    },
    hints: {
        timed: 'Enter minutes and seconds.',
        cardio: 'Enter the duration. Add the distance if you know it.',
        body: 'Count the reps. Exclude your body weight from the load.',
        paired: 'Choose weight per hand or total weight.',
        strength: 'Enter the external load you used.',
        assisted: 'Enter the assistance provided by the machine.',
        carry: 'Log the load carried and the distance.',
    },
    groups: {
        CHEST: 'Chest',
        BACK: 'Back',
        LEGS: 'Legs',
        SHOULDERS: 'Shoulders',
        ARMS: 'Arms',
        CORE: 'Core',
        FULL_BODY: 'Full body',
    },
    equipment: {
        DUMBBELL: 'Dumbbell',
        BARBELL: 'Barbell',
        BODYWEIGHT: 'Bodyweight',
        MACHINE: 'Machine',
        CABLE: 'Cable',
        SMITH_MACHINE: 'Smith machine',
        KETTLEBELL: 'Kettlebell',
        OTHER: 'Other',
    },
    muscles: {
        ABDUCTORS: 'Hip abductors',
        ADDUCTORS: 'Hip adductors',
        CHEST: 'Chest',
        SHOULDERS: 'Shoulders',
        UPPER_CHEST: 'Upper chest',
        MIDDLE_CHEST: 'Mid chest',
        LOWER_CHEST: 'Lower chest',
        LATS: 'Lats',
        RHOMBOIDS: 'Rhomboids',
        TRAPS: 'Trapezius',
        LOWER_BACK: 'Lower back',
        QUADS: 'Quadriceps',
        HAMSTRINGS: 'Hamstrings',
        GLUTES: 'Glutes',
        CALVES: 'Calves',
        HIP_FLEXORS: 'Hip flexors',
        FRONT_DELTS: 'Front delts',
        SIDE_DELTS: 'Side delts',
        REAR_DELTS: 'Rear delts',
        BICEPS: 'Biceps',
        TRICEPS: 'Triceps',
        FOREARMS: 'Forearms',
        ABS: 'Abs',
        OBLIQUES: 'Obliques',
    },
} satisfies typeof tr;

export const catalogResources = { tr, en };
export const catalogText = () => catalogResources[getLanguage()];

// useCatalog supplies Turkish filter IDs. Keep those identifiers separate from screen copy.
export function emptyReason(filter: string | null) {
    switch (filter) {
        case 'Favoriler':
            return 'favorites';
        case 'Son kullanılan':
            return 'recent';
        case 'Kişisel':
            return 'custom';
        case 'Arşiv':
            return 'archive';
        default:
            return 'search';
    }
}

export function muscleName(key: string) {
    const { muscles } = catalogText();
    return Object.prototype.hasOwnProperty.call(muscles, key)
        ? muscles[key as SpecificMuscle]
        : key.replace(/_/g, ' ');
}
