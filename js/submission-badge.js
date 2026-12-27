// Count work requiring teacher review, matching the existing submission queue.
export function pendingReviewRows({classes=[],assignments=[],submissions=[],reviews=[]}={}){
 const activeClasses=new Set(classes.filter(c=>!c.archived).map(c=>c.id));
 const activeWork=new Set(assignments.filter(a=>!a.archived&&activeClasses.has(a.class_id)).map(a=>a.id));
 const reviewed=new Set(reviews.map(r=>r.submission_id));
 const latest=new Map();
 for(const s of submissions){
  if(s.cleared||!activeWork.has(s.assignment_id))continue;
  const key=JSON.stringify([s.assignment_id,s.student_id]);
  if(!latest.has(key)||Number(s.version)>Number(latest.get(key).version))latest.set(key,s);
 }
 return [...latest.values()].filter(s=>(!s.sender||s.sender===s.student_id)&&!reviewed.has(s.id));
}
export const badgeText=count=>count>99?"99+":count>0?String(count):"";
export async function fetchReviewCount(api,snapshot){
 const page=async(table,columns,sort)=>{
  const rows=[];
  for(let offset=0;;offset+=500){
   let q=api.from(table).select(columns).order(sort);
   if(table==="submissions")q=q.is("cleared",null);
   const {data,error}=await q.range(offset,offset+499);
   if(error)throw error;
   rows.push(...data);
   if(data.length<500)return rows;
  }
 };
 const [submissions,reviews]=await Promise.all([
  page("submissions","id,assignment_id,student_id,version,sender","id"),
  page("reviews","submission_id","submission_id")
 ]);
 return pendingReviewRows({...snapshot,submissions,reviews}).length;
}
