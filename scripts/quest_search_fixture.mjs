export function quest_fixture(){
    const dialog=(content,role='npc',next_dialogs=[])=>({role,speaker:role==='npc'?'Guide':'',content,next_dialogs});
    const talk=(text,extras)=>({priority:0,begin_way:'auto',next_talks:[],trigger_ids:[],conditions:[],objects:['Guide'],trigger_points:[],dialogs:{1:dialog(text)},...extras});
    const flag={id:'outcome',type:'boolean',value:true,title:'Failure switch',subtitle:''};
    const num={id:'rank',type:'number',comparison:'greater',value:5,title:'Required rank',subtitle:''};
    const ext={id:'elsewhere',type:'step',task:'another',step:1,state:'failed',title:'Other quest',subtitle:''};
    const subtitle=(source,event,conditions)=>({type:'narration',source,event,step:1,conditions,dialogs:{1:dialog('Quest needle '+source)}});
    return {name:'Branching quest',description:'Quest needle overview',chapter:'',previous_tasks:[],suggested_tasks:[],
        steps:{1:{description:'First camp',hidden:false,talks:[1],finish_conditions:[{type:'talk',talk:1}],fail_conditions:[flag]}},
        talks:{1:talk('',{dialogs:{1:dialog('Choose','npc',[{dialog:2},{dialog:3}]),2:dialog('First road','select',[{dialog:4}]),
            3:dialog('Other road','select',[{dialog:5}]),4:dialog('Sunlit trail'),5:dialog('Quest needle fork / Quest needle fork')}}),
            2:talk('Quest needle optional',{begin_way:'manual',trigger_ids:['side']})},
        narrations:{failure:subtitle('failure','failed',[flag]),gated:subtitle('gated','start',[num,ext,'and']),
            dead: {...subtitle('dead','start',[]),after:'dead'}},
        bubbles:{camp:{type:'speech_bubble',action:'create',step:1,event:'finish',source:'camp',scope:'quest',api:'test',
            conditions:[],npc_id:1,dialog_id:1,text_sources:[],dialog:dialog('Quest needle bubble')}}};
}
