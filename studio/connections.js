import {api,btn,info,notify,message,preferences} from './ui.js'
async function bridge(action){
 const {enabled}=await api.bridge(action)
 btn('bridgeEnabled').checked=enabled
 btn('bridgeState').textContent=enabled?'Сервер доступен только на этом устройстве':'Сервер остановлен'
 btn('register').disabled=btn('copyConfig').disabled=!enabled
 if(action==='copy')notify('Конфигурация скопирована')
 if(action==='register')notify('Drama Cut добавлен. Откройте новую сессию Codex.')
}
btn('bridgeEnabled').onchange=e=>bridge(e.target.checked?'enable':'disable')
for(const [id,cmd] of [['register','register'],['copyConfig','copy']])btn(id).onclick=()=>bridge(cmd)
bridge('state')
btn('build').textContent=info.version;btn('buildName').textContent='Drama Cut '+info.version
async function updates(action,data){
 const b=btn('releaseState')
 b.textContent=action==='download'?'Загрузка и проверка архива…':'Проверяю…'
 const buttons=['checkUpdate','downloadUpdate','ghForget','autoUpdate']
 buttons.forEach(k=>btn(k).disabled=true)
 try{
   const r=await api.updates(action,data)
   btn('autoUpdate').checked=r.auto
   btn('ghForget').hidden=!r.legacyToken;btn('downloadUpdate').hidden=!r.available
   b.textContent=r.available?'Доступна версия '+r.latest:r.latest?'Установлена последняя версия':'Проверка и скачивание доступны без входа в GitHub.'
   if(action==='download')b.textContent='После скачивания распакуйте архив в новую папку. Проекты сохранятся.'
   btn('prefs').classList.toggle('hasUpdate',r.available)
   if(action==='check'&&r.available)notify('Доступна Drama Cut '+r.latest+' · Настройки → Обновления')
   return r
 }catch(e){b.textContent=e.message.replace(/^.*Error: /,'')}
 finally{buttons.forEach(k=>btn(k).disabled=false)}
}
btn('autoUpdate').onchange=e=>updates('auto',e.target.checked)
for(const [id,cmd] of [['ghForget','forget'],['releasePage','page'],['checkUpdate','check'],['downloadUpdate','download']])btn(id).onclick=()=>updates(cmd)
updates('state').then(r=>{if(r?.auto)updates('check')})
