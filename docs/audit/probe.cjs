// Run from the repository root with Node 24 after npm ci. No network or device access.
// Original TS functions + in-memory SQLite. The HTTP replies and Expo adapters are fixtures.
const {DatabaseSync} = require('node:sqlite')
const {randomUUID} = require('node:crypto')
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript')
const db = new DatabaseSync(':memory:')
let queries = 0, reply, payload
const sqlite = {
  execSync: sql => db.exec(sql),
  runAsync: async (sql, values=[]) => db.prepare(sql).run(...values),
  getFirstAsync: async (sql, values=[]) => db.prepare(sql).get(...values),
  getAllAsync: async (sql, values=[]) => { queries++; return db.prepare(sql).all(...values) }
}
const cache = new Map()
const mocks = {
  'expo-crypto': {randomUUID},
  'expo-sqlite': {openDatabaseSync: () => sqlite},
  '@react-native-async-storage/async-storage': {},
  '../../store/authStore': {useAuthStore:{getState:()=>({})}}
}
function load(file) {
  if (mocks[file]) return mocks[file]
  if (!file.startsWith('/') && !file.startsWith('.')) return require(file)
  const name = path.resolve(file)+'.ts'
  if (cache.has(name)) return cache.get(name)
  const exports = {}
  cache.set(name,exports)
  const code = ts.transpileModule(fs.readFileSync(name,'utf8'), {compilerOptions:{
    target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS
  }}).outputText
  new Function('exports','require',code)(exports, p => load(mocks[p] || !p.startsWith('.') ? p : path.resolve(path.dirname(name),p)))
  return exports
}
global.fetch = async (_, opts) => {
  payload = opts.body && JSON.parse(opts.body)
  return new Response(JSON.stringify(reply),{status:200})
}
process.env.EXPO_PUBLIC_API_BASE_URL = 'http://fixture.invalid'
async function inspect(){
 const storage = load('./src/services/storage/database')
 storage.initializeDatabase()
 const e = load('./src/services/storage/exerciseStorage')
 await e.seedExercises()
 const exercises = await e.getAllExercises()
 const {DEFAULT_EXERCISES:seed,EXPECTED_SEED_COUNT:declared} = load('./src/services/storage/defaultExercises')
 const plans = load('./src/data/featuredPlans').FEATURED_PLANS
 const refs = plans.flatMap(p=>p.sessions.flatMap(s=>s.exercises.map(e=>e.exerciseId)))
 const missing = refs.filter(id=>!exercises.some(e=>e.id===id))
 const summary = {catalog:{declared,seed:seed.length,rows:exercises.length,plans:plans.length,planSlots:refs.length,missing,search:{}}}
 for (const name of ['şınav','push up','push-up','plank','treadmill','cycling','running','barfiks','pull up','dumbbell']) {
   summary.catalog.search[name]=(await e.searchExercises({name})).length
 }
 const w = load('./src/services/storage/workoutStorage')
 const api = load('./src/services/api/workoutApi')
 const store = load('./src/store/workoutStore').useWorkoutStore.getState
 const a = load('./src/services/analytics/computeAnalytics')
 const p = load('./src/utils/progressionLogic')
 const ex = exercises.find(x=>x.name==='Dumbbell Bench Press')
 const pull = exercises.find(x=>x.name==='Pull Up')
 const map = new Map(exercises.map(x=>[x.id,x]))
 const log = {id:'entry',exerciseId:ex.id,order:0,notes:'log-note',sets:
   [['WARMUP',5,10,4],['WORKING',12,10,8],['DROP',8,8,9]].map(([setType,weightKg,reps,rpe],i)=>
      ({id:'s'+i,setType,weightKg,reps,rpe,setNumber:i+1,isCompleted:true,restDurationSeconds:90}))}
 store().startSession('test')
 store().addExerciseLog(log)
 store().setSessionNotes('session-note')
 store().endSession()
 const session = {...store().activeSession,bodyweightKg:70}
 const split = s=>a.computeMuscleGroupSplit([s],map).find(x=>x.group==='CHEST').value
 const heat = s=>a.computeWeeklyMuscleHeatmap([s],map)
 const sample = (exerciseId,weightKg,reps,rpe)=>({...session,logs:[{...log,exerciseId,sets:[{...log.sets[1],weightKg,reps,rpe}]}]})
 const bw = sample(pull.id,0,12,6)
 const suggest = (list,id)=>p.calculateProgressionSuggestion(list,id,8,8,12)?.suggestedWeightKg??null
 summary.metrics={liveEnd:session.volumeKg,avgRPE:session.averageRPE,split:split(session),warmupOnlyHeat:heat({...session,logs:[{...log,sets:[log.sets[0]]}]}),pullUpHeat:heat(bw),pullUpSuggestion:suggest([bw],pull.id),missingRPE:suggest([sample(ex.id,12,10,undefined)],ex.id),lastOnly:suggest([session],ex.id),withDifferentPast:suggest([session,sample(ex.id,20,10,9),sample(ex.id,25,10,10)],ex.id)}
 await w.saveWorkoutSession(session)
 const remote = {...session,id:'server-id',averageRpe:8,logs:[{...log,id:'server-log'}]}
 reply = {success:true,data:remote}
 const result = await api.postWorkout(session)
 const sync = {returnedId:result.id??'undefined',nestedId:result.data?.id}
 // A failed ID write is ignored by useWorkoutSession. Replay the subsequent delete + pull.
 await w.deleteWorkoutSession(session.id)
 await w.upsertWorkoutsFromBackend([remote])
 const restored=await w.getWorkoutHistory()
 sync.afterDeleteAndPull=restored.map(x=>x.id)
 sync.restoredFields = ['bodyweightKg','notes'].map(k=>restored[0]?.[k]??null).concat([restored[0]?.logs[0]?.notes??null,restored[0]?.logs[0]?.sets[0]?.restDurationSeconds??null])
 summary.sync=sync
 storage.clearAllData()
 try{await w.saveWorkoutSession({...session,logs:[{...log,exerciseId:'missing'}]})}catch(err){summary.partial={error:err.message,remainingParents:db.prepare('SELECT count(*) n FROM workout_sessions').get().n}}
 const t=load('./src/services/storage/templateStorage')
 const template={id:'test',name:'test',createdAt:session.startTime,updatedAt:session.startTime,primaryMuscleGroups:['CHEST'],exercises:[{id:'te',order:0,exerciseId:ex.id,targetSets:3,targetRepsMin:8,targetWeightKg:12}]}
 await load('./src/services/api/templateApi').createTemplate(template)
 summary.template={weightOnWire:payload.exercises[0].targetWeightKg??null}
 try{await t.saveTemplate(template)}catch(err){summary.template.maxOmitted=err.message;summary.template.remainingParents=db.prepare('SELECT count(*) n FROM workout_templates').get().n}
 storage.clearAllData()
 store().startSession('A')
 store().addExerciseLog(log)
 store().addExerciseLog({...log,id:'second',order:1})
 store().removeLog('entry')
 store().addExerciseLog({...log,id:'third',order:store().activeSession.logs.length})
 summary.ordersAfterRemoveAdd=store().activeSession.logs.map(x=>x.order)
 store().startSession('B')
 summary.afterSecondStart=store().activeSession.logs.length
 for (let i=0;i<100;i++){
   await w.saveWorkoutSession({...session,id:'sess'+i,startTime:new Date(Date.now()-i*86400000).toISOString(),logs:Array.from({length:5},(_,j)=>({...log,id:i+'-'+j,order:j,sets:log.sets.map(s=>({...s,id:i+'-'+j+'-'+s.id}))}))})
 }
 queries=0
 await w.getWorkoutHistory()
 summary.readsFor100Sessions5ExercisesEach=queries
 storage.clearAllData()
 const legacy=exercises[0]
 await w.saveWorkoutSession({...session,logs:[{...log,exerciseId:legacy.id}]})
 reply={data:exercises.slice(1)}
 await load('./src/services/api/exerciseApi').syncExercisesFromBackend('fixture')
 summary.orphanOnCatalogRemoval=db.prepare('PRAGMA foreign_key_check').all()
 console.log(JSON.stringify(summary,null,2))
}
inspect().catch(e=>{console.error(e);process.exitCode=1})
