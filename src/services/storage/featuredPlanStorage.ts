import { randomUUID } from 'expo-crypto';
import { FEATURED_PLANS } from '../../data/featuredPlans';
import type { WorkoutTemplate } from '../../types/workout.types';
import db, { owner } from './database';
import { canonicalId, DEFAULT_EXERCISES } from './defaultExercises';
import { enqueue } from './outbox';
import { insertTemplate } from './templateStorage';

export const featuredExercises = new Map(DEFAULT_EXERCISES.map((ex) => [ex.id, ex]));
export class UnavailablePlanError extends Error {}

// The owner and connection are captured when the confirmation dialog opens.
// A failure anywhere rolls back every session and every pending upload together.
export function saveFeaturedPlan(id: string, account: string, source: typeof db) {
    const plan = FEATURED_PLANS.find((p) => p.id === id);
    if (!plan || !owner || owner !== account || source !== db) throw new UnavailablePlanError();
    db.withTransactionSync(() => {
        const active = new Set(
            db
                .getAllSync<{ id: string }>('SELECT id FROM exercises WHERE isCustom=0 AND archived=0')
                .map((e) => e.id),
        );
        const now = new Date().toISOString();
        for (const session of plan.sessions) {
            const groups = new Set<WorkoutTemplate['primaryMuscleGroups'][number]>();
            const exercises = session.exercises.map((e, order) => {
                const exerciseId = canonicalId(e.exerciseId);
                const ex = featuredExercises.get(exerciseId);
                if (!ex || !active.has(exerciseId)) throw new UnavailablePlanError();
                groups.add(ex.primaryMuscleGroup);
                return { ...e, id: randomUUID(), exerciseId, order };
            });
            const template: WorkoutTemplate = {
                id: randomUUID(),
                name: session.name,
                description: plan.description,
                primaryMuscleGroups: [...groups],
                createdAt: now,
                updatedAt: now,
                exercises,
            };
            insertTemplate(template);
            enqueue('template', 'create', template.id, template);
        }
    });
}
