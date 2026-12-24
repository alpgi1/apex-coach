import { msg } from '../i18n/language';
export interface FeaturedExercise {
    exerciseId: string;
    targetSets: number;
    targetRepsMin: number;
    targetRepsMax: number;
}

export interface FeaturedSession {
    name: string;
    exercises: FeaturedExercise[];
}

export interface FeaturedPlan {
    id: string;
    name: string;
    abbreviation: string;
    color: string;
    tag: string;
    daysPerWeek: number;
    description: string;
    sessions: FeaturedSession[];
}

export const FEATURED_PLANS: FeaturedPlan[] = [
    {
        id: 'featured-ppl',
        name: 'Push Pull Legs',
        abbreviation: 'PPL',
        color: '#FF6000',
        get tag() { return msg('Orta seviye'); },
        daysPerWeek: 3,
        get description() { return msg('İtiş, çekiş ve bacak hareketleri için haftada üç ayrı antrenman.'); },
        sessions: [
            {
                name: 'PPL – Push',
                exercises: [
                    { exerciseId: 'a1000000-0000-0000-0000-000000000001', targetSets: 4, targetRepsMin: 6, targetRepsMax: 8 },   // Barbell Bench Press
                    { exerciseId: 'a1000000-0000-0000-0000-000000000036', targetSets: 3, targetRepsMin: 8, targetRepsMax: 10 },  // Incline Barbell Press
                    { exerciseId: 'a1000000-0000-0000-0000-000000000003', targetSets: 3, targetRepsMin: 12, targetRepsMax: 15 }, // Cable Fly
                    { exerciseId: 'a1000000-0000-0000-0000-000000000018', targetSets: 4, targetRepsMin: 5, targetRepsMax: 7 },   // Overhead Press
                    { exerciseId: 'a1000000-0000-0000-0000-000000000058', targetSets: 3, targetRepsMin: 12, targetRepsMax: 15 }, // Cable Lateral Raise
                    { exerciseId: 'a1000000-0000-0000-0000-000000000024', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Tricep Pushdown
                    { exerciseId: 'a1000000-0000-0000-0000-000000000025', targetSets: 3, targetRepsMin: 8, targetRepsMax: 10 },  // Skull Crusher
                ],
            },
            {
                name: 'PPL – Pull',
                exercises: [
                    { exerciseId: 'a1000000-0000-0000-0000-000000000006', targetSets: 4, targetRepsMin: 5, targetRepsMax: 8 },   // Barbell Row
                    { exerciseId: 'a1000000-0000-0000-0000-000000000008', targetSets: 4, targetRepsMin: 8, targetRepsMax: 12 },  // Lat Pulldown
                    { exerciseId: 'a1000000-0000-0000-0000-000000000009', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Seated Cable Row
                    { exerciseId: 'a1000000-0000-0000-0000-000000000020', targetSets: 3, targetRepsMin: 12, targetRepsMax: 15 }, // Face Pull
                    { exerciseId: 'a1000000-0000-0000-0000-000000000022', targetSets: 3, targetRepsMin: 8, targetRepsMax: 10 },  // Barbell Curl
                    { exerciseId: 'a1000000-0000-0000-0000-000000000026', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Hammer Curl
                ],
            },
            {
                name: 'PPL – Legs',
                exercises: [
                    { exerciseId: 'a1000000-0000-0000-0000-000000000011', targetSets: 4, targetRepsMin: 5, targetRepsMax: 7 },   // Barbell Squat
                    { exerciseId: 'a1000000-0000-0000-0000-000000000012', targetSets: 3, targetRepsMin: 8, targetRepsMax: 10 },  // Romanian Deadlift
                    { exerciseId: 'a1000000-0000-0000-0000-000000000013', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Leg Press
                    { exerciseId: 'a1000000-0000-0000-0000-000000000014', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Leg Curl
                    { exerciseId: 'a1000000-0000-0000-0000-000000000015', targetSets: 3, targetRepsMin: 12, targetRepsMax: 15 }, // Leg Extension
                    { exerciseId: 'a1000000-0000-0000-0000-000000000016', targetSets: 4, targetRepsMin: 15, targetRepsMax: 20 }, // Calf Raise
                ],
            },
        ],
    },
    {
        id: 'featured-upper-lower',
        name: 'Upper / Lower',
        abbreviation: 'U/L',
        color: '#4A9EFF',
        get tag() { return msg('Orta seviye'); },
        daysPerWeek: 4,
        get description() { return msg('Üst ve alt vücut antrenmanlarını dönüşümlü uygulayan dört günlük program.'); },
        sessions: [
            {
                name: 'Upper A – Horizontal',
                exercises: [
                    { exerciseId: 'a1000000-0000-0000-0000-000000000001', targetSets: 4, targetRepsMin: 6, targetRepsMax: 8 },   // Barbell Bench Press
                    { exerciseId: 'a1000000-0000-0000-0000-000000000006', targetSets: 4, targetRepsMin: 6, targetRepsMax: 8 },   // Barbell Row
                    { exerciseId: 'a1000000-0000-0000-0000-000000000036', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Incline Barbell Press
                    { exerciseId: 'a1000000-0000-0000-0000-000000000009', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Seated Cable Row
                    { exerciseId: 'a1000000-0000-0000-0000-000000000020', targetSets: 3, targetRepsMin: 12, targetRepsMax: 15 }, // Face Pull
                    { exerciseId: 'a1000000-0000-0000-0000-000000000024', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Tricep Pushdown
                    { exerciseId: 'a1000000-0000-0000-0000-000000000022', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Barbell Curl
                ],
            },
            {
                name: 'Lower A – Quad Focus',
                exercises: [
                    { exerciseId: 'a1000000-0000-0000-0000-000000000011', targetSets: 4, targetRepsMin: 5, targetRepsMax: 7 },   // Barbell Squat
                    { exerciseId: 'a1000000-0000-0000-0000-000000000012', targetSets: 3, targetRepsMin: 8, targetRepsMax: 10 },  // Romanian Deadlift
                    { exerciseId: 'a1000000-0000-0000-0000-000000000013', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Leg Press
                    { exerciseId: 'a1000000-0000-0000-0000-000000000014', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Leg Curl
                    { exerciseId: 'a1000000-0000-0000-0000-000000000052', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Walking Lunge
                    { exerciseId: 'a1000000-0000-0000-0000-000000000016', targetSets: 3, targetRepsMin: 15, targetRepsMax: 20 }, // Calf Raise
                ],
            },
            {
                name: 'Upper B – Vertical',
                exercises: [
                    { exerciseId: 'a1000000-0000-0000-0000-000000000018', targetSets: 4, targetRepsMin: 5, targetRepsMax: 7 },   // Overhead Press
                    { exerciseId: 'a1000000-0000-0000-0000-000000000007', targetSets: 4, targetRepsMin: 5, targetRepsMax: 8 },   // Pull Up
                    { exerciseId: 'a1000000-0000-0000-0000-000000000037', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Dumbbell Bench Press
                    { exerciseId: 'a1000000-0000-0000-0000-000000000008', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Lat Pulldown
                    { exerciseId: 'a1000000-0000-0000-0000-000000000003', targetSets: 3, targetRepsMin: 12, targetRepsMax: 15 }, // Cable Fly
                    { exerciseId: 'a1000000-0000-0000-0000-000000000025', targetSets: 3, targetRepsMin: 8, targetRepsMax: 10 },  // Skull Crusher
                    { exerciseId: 'a1000000-0000-0000-0000-000000000026', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Hammer Curl
                ],
            },
            {
                name: 'Lower B – Hip Focus',
                exercises: [
                    { exerciseId: 'a1000000-0000-0000-0000-000000000012', targetSets: 4, targetRepsMin: 6, targetRepsMax: 8 },   // Romanian Deadlift
                    { exerciseId: 'a1000000-0000-0000-0000-000000000050', targetSets: 4, targetRepsMin: 10, targetRepsMax: 12 }, // Hip Thrust
                    { exerciseId: 'a1000000-0000-0000-0000-000000000017', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Bulgarian Split Squat
                    { exerciseId: 'a1000000-0000-0000-0000-000000000015', targetSets: 3, targetRepsMin: 12, targetRepsMax: 15 }, // Leg Extension
                    { exerciseId: 'a1000000-0000-0000-0000-000000000053', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Seated Leg Curl
                    { exerciseId: 'a1000000-0000-0000-0000-000000000054', targetSets: 4, targetRepsMin: 15, targetRepsMax: 20 }, // Standing Calf Raise
                ],
            },
        ],
    },
    {
        id: 'featured-full-body',
        name: 'Full Body',
        abbreviation: 'FB',
        color: '#FF453A',
        get tag() { return msg('Her seviye'); },
        daysPerWeek: 3,
        get description() { return msg('Her seansta bütün ana kas gruplarını çalıştıran üç günlük program.'); },
        sessions: [
            {
                name: 'Full Body – Day 1',
                exercises: [
                    { exerciseId: 'a1000000-0000-0000-0000-000000000011', targetSets: 3, targetRepsMin: 5, targetRepsMax: 7 },   // Barbell Squat
                    { exerciseId: 'a1000000-0000-0000-0000-000000000001', targetSets: 3, targetRepsMin: 6, targetRepsMax: 8 },   // Barbell Bench Press
                    { exerciseId: 'a1000000-0000-0000-0000-000000000006', targetSets: 3, targetRepsMin: 6, targetRepsMax: 8 },   // Barbell Row
                    { exerciseId: 'a1000000-0000-0000-0000-000000000018', targetSets: 3, targetRepsMin: 6, targetRepsMax: 8 },   // Overhead Press
                    { exerciseId: 'a1000000-0000-0000-0000-000000000012', targetSets: 2, targetRepsMin: 10, targetRepsMax: 12 }, // Romanian Deadlift
                    { exerciseId: 'a1000000-0000-0000-0000-000000000024', targetSets: 2, targetRepsMin: 12, targetRepsMax: 15 }, // Tricep Pushdown
                ],
            },
            {
                name: 'Full Body – Day 2',
                exercises: [
                    { exerciseId: 'a1000000-0000-0000-0000-000000000012', targetSets: 4, targetRepsMin: 6, targetRepsMax: 8 },   // Romanian Deadlift
                    { exerciseId: 'a1000000-0000-0000-0000-000000000036', targetSets: 3, targetRepsMin: 8, targetRepsMax: 10 },  // Incline Barbell Press
                    { exerciseId: 'a1000000-0000-0000-0000-000000000007', targetSets: 3, targetRepsMin: 5, targetRepsMax: 8 },   // Pull Up
                    { exerciseId: 'a1000000-0000-0000-0000-000000000050', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Hip Thrust
                    { exerciseId: 'a1000000-0000-0000-0000-000000000021', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Dumbbell Shoulder Press
                    { exerciseId: 'a1000000-0000-0000-0000-000000000022', targetSets: 2, targetRepsMin: 10, targetRepsMax: 12 }, // Barbell Curl
                ],
            },
            {
                name: 'Full Body – Day 3',
                exercises: [
                    { exerciseId: 'a1000000-0000-0000-0000-000000000013', targetSets: 4, targetRepsMin: 8, targetRepsMax: 10 },  // Leg Press
                    { exerciseId: 'a1000000-0000-0000-0000-000000000037', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Dumbbell Bench Press
                    { exerciseId: 'a1000000-0000-0000-0000-000000000008', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Lat Pulldown
                    { exerciseId: 'a1000000-0000-0000-0000-000000000017', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Bulgarian Split Squat
                    { exerciseId: 'a1000000-0000-0000-0000-000000000020', targetSets: 3, targetRepsMin: 12, targetRepsMax: 15 }, // Face Pull
                    { exerciseId: 'a1000000-0000-0000-0000-000000000026', targetSets: 2, targetRepsMin: 12, targetRepsMax: 15 }, // Hammer Curl
                ],
            },
        ],
    },
    {
        id: 'featured-beginner',
        name: 'Beginner',
        abbreviation: 'BEG',
        color: '#34C759',
        get tag() { return msg('Başlangıç seviyesi'); },
        daysPerWeek: 3,
        get description() { return msg('Temel hareketleri öğrenmeye yönelik, tüm vücudu çalıştıran başlangıç programı.'); },
        sessions: [
            {
                name: 'Beginner – Day A',
                exercises: [
                    { exerciseId: 'a1000000-0000-0000-0000-000000000011', targetSets: 3, targetRepsMin: 8, targetRepsMax: 10 },  // Barbell Squat
                    { exerciseId: 'a1000000-0000-0000-0000-000000000001', targetSets: 3, targetRepsMin: 8, targetRepsMax: 10 },  // Barbell Bench Press
                    { exerciseId: 'a1000000-0000-0000-0000-000000000006', targetSets: 3, targetRepsMin: 8, targetRepsMax: 10 },  // Barbell Row
                    { exerciseId: 'a1000000-0000-0000-0000-000000000018', targetSets: 2, targetRepsMin: 10, targetRepsMax: 12 }, // Overhead Press
                    { exerciseId: 'a1000000-0000-0000-0000-000000000027', targetSets: 3, targetRepsMin: 1, targetRepsMax: 1 },   // Plank (time)
                ],
            },
            {
                name: 'Beginner – Day B',
                exercises: [
                    { exerciseId: 'a1000000-0000-0000-0000-000000000048', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Goblet Squat
                    { exerciseId: 'a1000000-0000-0000-0000-000000000037', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Dumbbell Bench Press
                    { exerciseId: 'a1000000-0000-0000-0000-000000000008', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Lat Pulldown
                    { exerciseId: 'a1000000-0000-0000-0000-000000000021', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Dumbbell Shoulder Press
                    { exerciseId: 'a1000000-0000-0000-0000-000000000014', targetSets: 2, targetRepsMin: 12, targetRepsMax: 15 }, // Leg Curl
                ],
            },
            {
                name: 'Beginner – Day C',
                exercises: [
                    { exerciseId: 'a1000000-0000-0000-0000-000000000013', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Leg Press
                    { exerciseId: 'a1000000-0000-0000-0000-000000000036', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Incline Barbell Press
                    { exerciseId: 'a1000000-0000-0000-0000-000000000009', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Seated Cable Row
                    { exerciseId: 'a1000000-0000-0000-0000-000000000012', targetSets: 3, targetRepsMin: 10, targetRepsMax: 12 }, // Romanian Deadlift
                    { exerciseId: 'a1000000-0000-0000-0000-000000000027', targetSets: 3, targetRepsMin: 1, targetRepsMax: 1 },   // Plank (time)
                ],
            },
        ],
    },
];
