const { Client, GatewayIntentBits, Partials, REST, Routes, SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const fs = require('fs-extra');

const TOKEN = process.env.TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID = process.env.GUILD_ID;
const LOG_CHANNEL = process.env.LOG_CHANNEL;
const MOD_ROLE = process.env.ADMIN_ROLE;
const COOLDOWN_MINUTES = 60;
const GEN_CHANNEL = process.env.GEN_CHANNEL;

let data = fs.readJSONSync('./services.json');
function save(){ fs.writeJSONSync('./services.json', data, {spaces:2}); }

const client = new Client({
 intents:[GatewayIntentBits.Guilds,GatewayIntentBits.GuildMessages,GatewayIntentBits.DirectMessages],
 partials:[Partials.Channel]
});

client.once('ready',()=>{ console.log('Bot ready'); });

const commands=[
 new SlashCommandBuilder().setName('addservice').setDescription('Add service (MOD only)').addStringOption(o=>o.setName('name').setDescription('Name').setRequired(true)),
 new SlashCommandBuilder().setName('add').setDescription('Add account (MOD only)').addStringOption(o=>o.setName('service').setDescription('Service').setRequired(true)).addStringOption(o=>o.setName('account').setDescription('user:pass').setRequired(true)),
 new SlashCommandBuilder().setName('gen').setDescription('Generate account').addStringOption(o=>o.setName('service').setDescription('Service').setRequired(true)),
 new SlashCommandBuilder().setName('stock').setDescription('Stock count (MOD only)'),
 new SlashCommandBuilder().setName('wipestock').setDescription('Wipe stock (MOD only)').addStringOption(o=>o.setName('service').setDescription('Service').setRequired(false))
];

client.on('interactionCreate', async(inter)=>{
 if(!inter.isChatInputCommand()) return;

 const cmd=inter.commandName;
 const isMod = inter.member.roles.cache.has(MOD_ROLE);

 if(cmd==='addservice'){
   if(!isMod) return inter.reply({content:'No permission',ephemeral:true});
   let name=inter.options.getString('name').toLowerCase();
   if(!data.services[name]) data.services[name]={stock:[]};
   save();
   return inter.reply({content:`Service **${name}** added.`});
 }

 if(cmd==='add'){
   if(!isMod) return inter.reply({content:'No permission',ephemeral:true});
   let s=inter.options.getString('service').toLowerCase();
   let acc=inter.options.getString('account');
   if(!data.services[s]) data.services[s]={stock:[]};
   data.services[s].stock.push(acc);
   save();
   return inter.reply({content:`Added to **${s}**.`});
 }

 if(cmd==='stock'){
   if(!isMod) return inter.reply({content:'No permission',ephemeral:true});
   let msg='Stock counts:\n';
   for(let s in data.services){
      msg+=`${s}: ${data.services[s].stock.length}\n`;
   }
   return inter.reply(msg||'No services.');
 }

 if(cmd==='wipestock'){
   if(!isMod) return inter.reply({content:'No permission',ephemeral:true});
   let s=inter.options.getString('service');
   if(s){
     if(data.services[s]) data.services[s].stock=[];
   } else {
     for(let x in data.services) data.services[x].stock=[];
   }
   save();
   return inter.reply('Stock wiped.');
 }

 if(cmd==='gen'){
   if(inter.channel.id !== GEN_CHANNEL)
     return inter.reply({content:`You can only use /gen in <#${GEN_CHANNEL}>`,ephemeral:true});

   let s=inter.options.getString('service').toLowerCase();
   if(!data.services[s] || data.services[s].stock.length===0)
      return inter.reply({content:'Out of stock.',ephemeral:true});

   if(!isMod){
     if(!global.cooldowns) global.cooldowns=new Map();
     let key = `${inter.user.id}_${s}`;
     let last=global.cooldowns.get(key)||0;
     if(Date.now()-last < COOLDOWN_MINUTES*60000)
       return inter.reply({content:`Cooldown active.`,ephemeral:true});
     global.cooldowns.set(key, Date.now());
   }

   let acc = data.services[s].stock.shift();
   save();

   const embed = new EmbedBuilder()
     .setTitle(`Your ${s} account`)
     .setDescription(acc)
     .setColor('#8b0000')
     .setImage('attachment://BleachHacksCodura.png');

   await inter.user.send({embeds:[embed], files:[{attachment:'./images/BleachHacksCodura.png', name:'BleachHacksCodura.png'}]});
   inter.reply({content:'Check your DMs!',ephemeral:true});

   if(LOG_CHANNEL){
     let ch=client.channels.cache.get(LOG_CHANNEL);
     if(ch) ch.send(`User ${inter.user.tag} generated ${s}: ${acc}`);
   }
 }
});

(async()=>{
 const rest=new REST({version:'10'}).setToken(TOKEN);
 await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),{body:commands});
 client.login(TOKEN);
})();