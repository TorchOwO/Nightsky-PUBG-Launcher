const {contextBridge,ipcRenderer}=require('electron')
const api={}
for(const key of ['read','refresh','save','run','login','logout','help','folder','update','minimize','close']) {
    api[key]=value=>ipcRenderer.invoke('sky:'+key,value)
}
api.onProgress=fn=>ipcRenderer.on('progress',(_,state)=>fn(state))
contextBridge.exposeInMainWorld('sky',Object.freeze(api))
