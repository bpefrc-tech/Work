(() => {
  'use strict';
  const API='https://sztagqafqplarggxhvny.supabase.co/functions/v1/bpe-work-api';
  const KEY='sb_publishable_52lRxkVugE1MWbhteXCG4A_vt7k7TUb';
  const input=document.getElementById('portal-excel-import');
  const status=document.getElementById('portal-import-status');
  const message=document.getElementById('portal-import-message');
  const progress=document.getElementById('portal-import-progress');
  const percent=document.getElementById('portal-import-percent');
  const spinner=document.getElementById('portal-import-spinner');
  if(!input||!status||!message)return;
  const say=(text,value=0,state='loading')=>{
    status.hidden=false;status.dataset.state=state;message.textContent=text;
    if(progress){progress.value=Math.max(0,Math.min(100,Number(value)||0));progress.hidden=state!=='loading';}
    if(percent){percent.textContent=state==='loading'?`${Math.round(value)}%`:'';percent.hidden=state!=='loading';}
    if(spinner)spinner.hidden=state!=='loading';
  };
  const api=async(action,payload={})=>{
    const response=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json','apikey':KEY},body:JSON.stringify({action,payload})});
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data.message||data.error||response.statusText||'เชื่อมต่อฐานข้อมูลไม่สำเร็จ');
    return data;
  };
  const norm=value=>String(value??'').trim().replace(/\s+/g,' ').toUpperCase();
  const normalizeColumn=value=>String(value??'').trim().toLowerCase().replace(/[\s_.-]+/g,'').replace(/\//g,'');
  const findKey=(keys,names)=>{
    const normalized=keys.map(key=>[key,normalizeColumn(key)]);
    const aliases=names.map(normalizeColumn);
    const exact=normalized.find(([,value])=>aliases.includes(value));
    if(exact)return exact[0];
    const fuzzy=aliases.filter(value=>value.length>=4);
    return normalized.find(([,value])=>fuzzy.some(alias=>value.includes(alias)||alias.includes(value)))?.[0]||'';
  };
  const normalizeGroup=value=>{
    const text=String(value??'').trim().toUpperCase();
    if(text==='IBL'||text==='BL1')return 'IBL';
    if(text==='BLE'||text==='BL2')return 'BLE';
    return '';
  };
  const inferGroup=value=>{
    const text=String(value??'').trim().toUpperCase();
    const exact=normalizeGroup(text);if(exact)return exact;
    if(/(^|[^A-Z0-9])(?:IBL|BL1)(?=$|[^A-Z0-9])/.test(text))return 'IBL';
    if(/(^|[^A-Z0-9])(?:BLE|BL2)(?=$|[^A-Z0-9])/.test(text))return 'BLE';
    return '';
  };
  const groupOf=record=>{
    const data=record?.data||record||{};
    const concession=inferGroup(data.concession??data.Concession??data.legacySource?.Concession??data.legacySource?.concession??data.legacySource?.bl??data.legacySource?.BL??data.bl??data.BL??data.legacyBL);
    return concession||normalizeGroup(record?.group_key)||normalizeGroup(record?.group)||normalizeGroup(data.group);
  };
  const label=group=>group==='IBL'?'BL1':'BL2';
  const updateProgress=(done,total)=>{const pct=total?Math.round(10+(done/total)*80):10;if(progress)progress.value=pct;if(percent)percent.textContent=pct+'%';};
  input.addEventListener('change',async()=>{
    const file=input.files?.[0];if(!file)return;
    input.disabled=true;
    say('กำลังตรวจสอบไฟล์และฐานข้อมูลกลาง',2,'loading');
    try{
      if(!window.XLSX)throw new Error('โหลดตัวอ่าน Excel ไม่สำเร็จ กรุณารีเฟรชหน้าแล้วลองใหม่');
      const latest=await api('load',{});
      const base=(latest.workOrders||[]).map(record=>{
        const data=record.data||{};
        return {...data,group:groupOf(record),workOrder:String(data.workOrder??data['Work Order']??data['WORK ORDER']??data.wo??record.work_order??'').trim()};
      }).filter(row=>row.group&&norm(row.workOrder));
      const previous=new Map(base.map(row=>[row.group+':'+norm(row.workOrder),row]));
      const workbook=XLSX.read(await file.arrayBuffer(),{type:'array',cellDates:true});
      const imported=new Map(),seen=new Map(),groups=new Set();
      const optional=[
        ['location',['Location','สถานที่','สถานที่ปฏิบัติงาน','พื้นที่']],
        ['workingArea',['Working Area','WorkingArea','Work Area','พื้นที่ทำงาน']],
        ['picNo',['PIC No','PIC No.','PIC','ผู้รับผิดชอบ']],
        ['targetStart',['Target Start','TargetStart','วันที่เริ่มตามแผน']],
        ['targetFinish',['Target Finish','TargetFinish','วันที่สิ้นสุดตามแผน']],
        ['concession',['Concession','เลข Concession']]
      ];
      let skipped=0;
      for(const sheetName of workbook.SheetNames){
        const raw=XLSX.utils.sheet_to_json(workbook.Sheets[sheetName],{defval:''});
        if(!raw.length)continue;
        const keys=Object.keys(raw[0]);
        const woKey=findKey(keys,['Work Order','WorkOrder','WO','เลขที่ Work Order','เลข WO','หมายเลข Work Order']);
        const descKey=findKey(keys,['Description','รายละเอียด','รายละเอียดงาน','คำอธิบาย']);
        const typeKey=findKey(keys,['Type','ประเภท','ประเภทงาน','Order Type','OrderType','Work Type','WorkType','WO Type','ประเภทใบสั่งงาน']);
        const statusAliases=['Work Status','WorkStatus','Job Status','JobStatus','Assignment Status','Assign Status','Status','System Status','User Status','สถานะงาน','สถานะ','สถานะใบสั่งงาน','สถานะ Work Order'];
        const statusKey=findKey(keys,statusAliases)||keys.find(key=>/status|สถานะ/i.test(String(key)))||'';
        const groupKey=findKey(keys,['Group','กลุ่ม','กลุ่มงาน','BL','BL Location','BL / Location']);
        const fieldKeys=Object.fromEntries(optional.map(([field,aliases])=>[field,findKey(keys,aliases)]));
        if(!woKey||!descKey){skipped+=raw.length;continue;}
        for(const row of raw){
          const workOrder=String(row[woKey]??'').trim();if(!workOrder){skipped++;continue;}
          const concessionValue=fieldKeys.concession?row[fieldKeys.concession]:'';
          const concessionText=String(concessionValue??'').trim().toUpperCase();
          const concessionGroup=inferGroup(concessionText);
          const explicitGroup=normalizeGroup(groupKey?row[groupKey]:'');
          const sheetGroup=normalizeGroup(sheetName);
          // The source BL column is authoritative. Sheet name is the fallback; Concession is only a fallback when it explicitly contains BL1/BL2.
          const group=explicitGroup||sheetGroup||concessionGroup;
          if(!group){skipped++;continue;}
          const key=norm(workOrder);
          if(seen.has(key))throw new Error('ไฟล์มี Work Order ซ้ำ: '+workOrder+' ('+label(seen.get(key))+' / '+label(group)+')');
          const existing=base.find(item=>norm(item.workOrder)===key);
          if(existing&&existing.group!==group)throw new Error('Work Order '+workOrder+' มีอยู่แล้วใน '+label(existing.group)+' ห้ามซ้ำข้าม BL1/BL2');
          seen.set(key,group);
          const id=group+':'+key,old=previous.get(id)||{};
          const sourceData=Object.fromEntries(keys.map(column=>[String(column).trim(),row[column] instanceof Date?row[column].toISOString():String(row[column]??'').trim()]));
          const record={...old,sourceData,workOrder,description:String(row[descKey]??'').trim(),type:typeKey?String(row[typeKey]??'').trim():'',group,bl:label(group)};
          record.status=statusKey?String(row[statusKey]??'').trim():'';
          for(const [field,column] of Object.entries(fieldKeys))if(column)record[field]=String(row[column]??'').trim();
          if(fieldKeys.concession)record.concession=label(group); // Store canonical BL group; preserve original Concession in sourceData.
          groups.add(group);imported.set(id,{id,group,data:record});
        }
      }
      const records=[...imported.values()];
      if(!records.length)throw new Error('ไม่พบ Work Order ที่นำเข้าได้ กรุณาตรวจสอบคอลัมน์ Work Order, Description และ Concession/BL');
      say('ตรวจสอบไฟล์ผ่าน '+records.length.toLocaleString('en-US')+' รายการ กำลังเตรียมบันทึกข้อมูล',10,'loading');
      const importId=crypto.randomUUID(),batchSize=100,total=Math.ceil(records.length/batchSize);
      let stagedRows=0;
      for(let batchNo=0;batchNo<total;batchNo++){
        const batch=records.slice(batchNo*batchSize,(batchNo+1)*batchSize);
        const result=await api('upsert_work_orders',{__batchImport:true,importId,batchNo,totalBatches:total,records:batch});
        if(!result||Number(result.staged)!==batch.length)throw new Error('รับข้อมูลชุดที่ '+(batchNo+1)+' ไม่ครบ ระบบยังไม่แทนที่ข้อมูลเดิม');
        stagedRows+=Number(result.staged);updateProgress(stagedRows,records.length);
        say('กำลังนำเข้าข้อมูล Work Order '+stagedRows.toLocaleString('en-US')+' / '+records.length.toLocaleString('en-US')+' รายการ',progress?.value??10,'loading');
      }
      if(stagedRows!==records.length)throw new Error('จำนวนข้อมูลที่เตรียมไว้ไม่ครบ ระบบยังไม่แทนที่ข้อมูลเดิม');
      say('ข้อมูลครบแล้ว กำลังยืนยันการอัปเดตฐานข้อมูลกลาง',93,'loading');
      const saved=await api('upsert_work_orders',{__finalizeImport:true,importId});
      if(!saved||Number(saved.saved)!==records.length)throw new Error('ฐานข้อมูลกลางยืนยันจำนวนรายการไม่ครบ กรุณาตรวจสอบก่อนนำเข้าใหม่');
      say('บันทึกแล้ว กำลังตรวจสอบข้อมูลในฐานข้อมูลกลาง',97,'loading');
      const verify=await api('load',{});
      const verified=(verify.workOrders||[]).filter(row=>groups.has(groupOf(row)));
      const verifiedKeys=new Set(verified.map(row=>groupOf(row)+':'+norm(row.data?.workOrder??row.data?.['Work Order']??row.data?.['WORK ORDER']??row.data?.wo??row.work_order??'')));
      const expectedByGroup=new Map([...groups].map(group=>[group,records.filter(row=>row.group===group).length]));
      for(const group of groups){
        const expected=records.filter(row=>row.group===group);
        const actual=verified.filter(row=>groupOf(row)===group).length;
        if(actual!==expectedByGroup.get(group)||expected.some(row=>!verifiedKeys.has(row.id)))throw new Error('บันทึกแล้วแต่ตรวจสอบรายการ '+label(group)+' ไม่ครบหรือไม่ตรงกัน กรุณาติดต่อผู้ดูแลระบบ');
      }
      const counts=[...groups].map(group=>label(group)+' '+expectedByGroup.get(group).toLocaleString('en-US')+' รายการ').join(' / ');
      say('นำเข้าข้อมูลสำเร็จ ฐานข้อมูลกลางยืนยันแล้ว '+records.length.toLocaleString('en-US')+' รายการ ('+counts+') เพิ่มใหม่ '+records.filter(row=>!previous.has(row.id)).length.toLocaleString('en-US')+' / ปรับปรุง '+records.filter(row=>previous.has(row.id)).length.toLocaleString('en-US')+' / ข้าม '+skipped.toLocaleString('en-US')+' รายการ — ประวัติ Permit ไม่ถูกแก้ไข',100,'success');
    }catch(error){
      console.error('Portal Excel import failed:',error);
      say('นำเข้าไม่สำเร็จ: '+(error?.message||'เกิดข้อผิดพลาด')+' — โปรดตรวจสอบสถานะฐานข้อมูลก่อนนำเข้าใหม่',0,'error');
    }finally{input.disabled=false;input.value='';}
  });
})();