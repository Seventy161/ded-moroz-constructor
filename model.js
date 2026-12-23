import * as rep from './repertoire.js';
import {cues, games} from './content.js';

export const MAIN = 780;
export const LIMIT = 900;
export const GIFT_ALERT = 600;
export const defaults = () => ({count:1, ages:[5], room:'normal', parents:true, poems:true, phrases:true, answers:true, rope:false, otters:false, riddleMode:'short'});

export function normalize(value = {}) {
  const count = Number.isInteger(value.count) && value.count >= 1 && value.count <= 6 ? value.count : 1;
  return {
    count,
    ages:Array.from({length:count}, (_, index) => {
      const age = value.ages?.[index];
      return Number.isInteger(age) && age >= 0 && age <= 17 ? age : 5;
    }),
    room:['small','normal','large'].includes(value.room) ? value.room : 'normal',
    parents:typeof value.parents === 'boolean' ? value.parents : true,
    poems:typeof value.poems === 'boolean' ? value.poems : true,
    answers:value.answers !== false,
    rope:value.rope === true,
    otters:value.otters === true,
    riddleMode:['short','medium','full'].includes(value.riddleMode) ? value.riddleMode : 'short',
    phrases:typeof value.phrases === 'boolean' ? value.phrases : true
  };
}

export function buildPlan(settings) {
  const {count, ages, room, parents, poems, rope, otters} = normalize(settings);
  const youngest = Math.min(...ages);
  const oldest = Math.max(...ages);
  const young = youngest <= 3;
  const older = oldest >= 7;
  const allInfants = oldest === 0;
  const mixed = youngest < 7 && older;
  const transfer = (count - 1) * (poems ? 24 : 18);
  const gameKey = allInfants || room === 'small' && !older ? 'exercise'
    : older ? 'magnet' : young ? 'snowballs' : room === 'large' && count >= 4 ? 'circle' : 'walk';
  const game = games[gameKey];
  const movement = mixed
    ? 'Старшие проводят оленя по лабиринту. Младшие могут выбирать маршрут и наблюдать вместе со взрослым.'
    : allInfants ? 'Снегурочка и взрослый показывают простые движения, малыш наблюдает или повторяет с помощью взрослого.'
    : game.action;
  const riddle = allInfants ? 'Взрослые угадывают, малыш слушает.'
    : young ? 'Задайте простую загадку, при необходимости родители подсказывают.'
    : 'Предложите загадку-обманку и попросите ответить хором.';
  const quiz = [riddle];
  if (mixed && young) quiz.push('Затем предложите загадку-обманку старшим.');
  if (parents) quiz.push('Предложите родителям короткий конкурс со скороговоркой про Макао.');
  else if (older) quiz.push('Предложите старшим скороговорку про Макао.');
  const say = text => ({speaker:'Дед Мороз', text});
  const gameCue = gameKey === 'walk' ? say(rep.walkCue) : gameKey === 'magnet' ? say(rep.magnetCue) : game.cue;
  const stages = [
    {id:'snow', title:'Вход Снегурочки, знакомство, снежинки', role:'Снегурочка', seconds:120, action:'Поздоровайтесь, познакомьтесь и предложите показать, как кружатся снежинки. Вместе позовите Деда Мороза.', cues:[cues.snow], cards:['winter'], props:[]},
    {id:'arrival', title:'Появление Деда Мороза, знакомство, ёлочка', role:'Дед Мороз и Снегурочка', seconds:90, action:'Дед Мороз входит, здоровается, знакомится с детьми и обращает внимание на ёлочку.', cues:[cues.arrival,cues.tree], props:[]},
    {id:'movement', title:game.name, role:'Снегурочка', seconds:120-Math.ceil(transfer/2), action:movement, cues:[gameCue], cards:['walk','magnet'].includes(gameKey)?[gameKey]:[], props:game.props},
    {id:'quiz', title:'Загадки и скороговорки', role:'Дед Мороз', seconds:120-Math.floor(transfer/2), action:quiz.join(' ')+' При нехватке времени завершите конкурс и переходите к волшебству.', cues:parents?[say(rep.quizCue),cues.macao]:[say(rep.quizCue)], cards:['riddles',...(parents?['macao',...(otters?['otters']:[]),'contest']:older?['macao']:[])], props:[]},
    {id:'magic', title:'Волшебные огоньки, зажигание ёлочки', role:'Дед Мороз и Снегурочка', seconds:120, action:'Соберите пять волшебных огоньков в пакет и вместе зажгите ёлочку. Если ёлки нет, зажгите подготовленный светодиодный огонёк.', cues:[cues.lights,say(rep.spell)], cards:['lights',...(rope?['rope']:[])], props:['Крафтовый пакет со скрытым светодиодным устройством','Светящийся напальчник','Ёлка с гирляндой или светодиодный огонёк']},
    {id:'gifts', title:poems?'Стихи и подарки':'Вручение подарков', role:'Дед Мороз и Снегурочка', seconds:150+transfer, action:(poems?(count>=4?'Предложите каждому желающему прочитать по короткому четверостишию. ':'Предложите детям прочитать подготовленные стихи. '):'Сразу переходите к вручению. ')+'Вручите подарки детям и один набор семян для выращивания ели всей семье.', cues:[cues.askGifts,say(rep.bagCue),say(rep.seatCue),say(rep.familyCue),say(rep.seedsCue)], cards:['gifts','family'], props:['Мешок', 'Детские подарки — '+count+' шт.','Один семейный набор для выращивания ели']},
    {id:'farewell', title:'Фото и прощание', role:'Дед Мороз и Снегурочка', seconds:60, action:'Сделайте общее фото, пожелайте семье счастья и попрощайтесь.', cues:[cues.photo,say(rep.farewellCue),say(rep.doorCue)], cards:['farewell'], props:['Телефон или фотоаппарат семьи']},
    {id:'reserve', title:'Резерв до прощания', role:'Дед Мороз и Снегурочка', seconds:120, action:'При необходимости потратьте это время до прощания, например на вручение подарков или общее фото.', cues:[cues.reserve], props:[]}
  ];
  let start = 0;
  return stages.map(stage => {
    const timed = {...stage,start};
    start += stage.seconds;
    return timed;
  });
}

export function clock(seconds) {
  return String(Math.floor(seconds / 60)).padStart(2,'0') + ':' + String(seconds % 60).padStart(2,'0');
}
