export const Photos = {
    row: require('../../assets/forma/row.jpg'),
    press: require('../../assets/forma/press.jpg'),
    plank: require('../../assets/forma/plank.jpg'),
    barbell: require('../../assets/forma/barbell.jpg'),
    bench: require('../../assets/forma/bench.jpg'),
    squat: require('../../assets/forma/squat.jpg'),
    cable: require('../../assets/forma/cable.jpg'),
    lift: require('../../assets/forma/lift.jpg'),
    rack: require('../../assets/forma/rack.jpg'),
    weights: require('../../assets/forma/weights.jpg'),
    dumbbell: require('../../assets/forma/dumbbell.png'),
};

// Only show a specific movement when the variation matches the photograph.
export function exerciseCover(name: string) {
    switch (name) {
        case 'Dumbbell Shoulder Press':
            return Photos.press;
        case 'One Arm Dumbbell Row':
            return Photos.row;
        case 'Barbell Bench Press':
            return Photos.bench;
        case 'Barbell Squat':
            return Photos.squat;
        case 'Cable Fly':
        case 'Cable Crossover':
            return Photos.cable;
        case 'Side Plank':
            return Photos.plank;
        default:
            if (/dumbbell/i.test(name)) return Photos.weights;
            if (/barbell|deadlift/i.test(name)) return Photos.barbell;
            return Photos.rack;
    }
}

export const planCovers: Record<string, number> = {
    'featured-ppl': Photos.row,
    'featured-upper-lower': Photos.press,
    'featured-full-body': Photos.lift,
    'featured-beginner': Photos.plank,
};
