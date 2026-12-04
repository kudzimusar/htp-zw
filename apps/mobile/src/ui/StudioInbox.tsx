import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { services } from "../services";
import { useAsync } from "../hooks/useAsync";
import { hasServerCapability } from "../security/capabilities";
import { colors, radius, spacing } from "../theme/tokens";
import { StudioThreadPanel } from "./StudioCommunications";

export function StudioInboxPanel(){
  const [version,setVersion]=useState(0);
  const [announcementOpen,setAnnouncementOpen]=useState(false);
  const [annTitle,setAnnTitle]=useState("");
  const [annBody,setAnnBody]=useState("");
  const [annPriority,setAnnPriority]=useState<"normal"|"high"|"urgent">("normal");
  const [annRequiresAck,setAnnRequiresAck]=useState(false);
  const [annStatus,setAnnStatus]=useState("");
  const [directTitle,setDirectTitle]=useState("");
  const [directStatus,setDirectStatus]=useState("");
  const [activeDirectThreadId,setActiveDirectThreadId]=useState<string|null>(null);

  const authSnap=useAsync(()=>services.authorization.getSnapshot(),[]);
  const inbox=useAsync(()=>services.newsroomCommunication.listInbox("all",50),[version]);
  const announcements=useAsync(()=>services.newsroomCommunication.listAnnouncements(),[version]);
  const directThreads=useAsync(()=>services.newsroomCommunication.listThreads({threadType:"general"}),[version]);

  const canAnnounce=Boolean(authSnap.data && hasServerCapability(authSnap.data,"communication.announce"));

  const act=async(kind:"read"|"ack"|"archive",id:string)=>{
    if(kind==="read") await services.newsroomCommunication.markRead(id,true);
    if(kind==="ack") await services.newsroomCommunication.acknowledge(id);
    if(kind==="archive") await services.newsroomCommunication.archive(id);
    setVersion(value=>value+1);
  };

  const publishAnnouncement=async()=>{
    const title=annTitle.trim();
    const body=annBody.trim();
    if(!title || !body){
      setAnnStatus("Announcement title and body are required.");
      return;
    }
    if(!services.newsroomCommunication.publishAnnouncement){
      setAnnStatus("Server-authorized announcement publishing is unavailable.");
      return;
    }
    try{
      await services.newsroomCommunication.publishAnnouncement({
        title,
        body,
        audienceScope:"all_staff",
        priority:annPriority,
        requiresAck:annRequiresAck
      });
      setAnnTitle("");
      setAnnBody("");
      setAnnRequiresAck(false);
      setAnnouncementOpen(false);
      setAnnStatus("Announcement published.");
      setVersion(value=>value+1);
    }catch(error){
      setAnnStatus(error instanceof Error?error.message:"Failed to publish announcement.");
    }
  };

  const startDirectThread=async()=>{
    const title=directTitle.trim();
    if(!title){
      setDirectStatus("Direct thread subject is required.");
      return;
    }
    try{
      const id=await services.newsroomCommunication.createThread({
        threadType:"general",
        title
      });
      setDirectTitle("");
      setDirectStatus("Direct staff thread opened.");
      setActiveDirectThreadId(id);
      setVersion(value=>value+1);
    }catch(error){
      setDirectStatus(error instanceof Error?error.message:"Failed to create direct thread.");
    }
  };

  if(inbox.loading){
    return <View style={styles.panel}><Text style={styles.muted}>Loading server-authorized Inbox…</Text></View>;
  }
  if(inbox.error){
    return <View style={styles.panel}><Text style={styles.error}>{inbox.error.message}</Text></View>;
  }

  const data=inbox.data;
  const items=data?.items ?? [];
  const summary=data?.summary;

  return (
    <View style={styles.wrap}>
      <View style={styles.metrics}>
        <Metric label="Unread" value={summary?.unreadTotal ?? 0} />
        <Metric label="Mentions" value={summary?.mentions ?? 0} />
        <Metric label="Urgent" value={summary?.urgent ?? 0} />
        <Metric label="Needs acknowledgement" value={summary?.unacknowledged ?? 0} />
      </View>
      <View style={styles.panel}>
        <Text style={styles.title}>Inbox</Text>
        <Text style={styles.muted}>Durable server notifications only. Realtime events never replace this read model.</Text>
        {items.length===0 ? <Text style={styles.empty}>Your Inbox is clear.</Text> : items.map(item=>(
          <View style={styles.row} key={item.id}>
            <View style={styles.copy}>
              <Text style={styles.itemTitle}>{item.category.toUpperCase()} · {item.eventType}</Text>
              <Text style={styles.meta}>{item.priority.toUpperCase()} · {item.readAt ? "READ" : "UNREAD"}</Text>
            </View>
            <View style={styles.actions}>
              {!item.readAt && <Action label="Read" onPress={()=>void act("read",item.id)} />}
              {item.requiresAck && !item.acknowledgedAt && <Action label="Acknowledge" onPress={()=>void act("ack",item.id)} />}
              <Action label="Archive" onPress={()=>void act("archive",item.id)} />
            </View>
          </View>
        ))}
      </View>

      <View style={styles.panel} testID="studio-inbox-announcements">
        <View style={styles.sectionHeader}>
          <View style={styles.copy}>
            <Text style={styles.title}>Editorial Announcements</Text>
            <Text style={styles.muted}>All-staff and desk notices governed by newsroom_announcements and communication.announce.</Text>
          </View>
          {canAnnounce && (
            <Action
              label={announcementOpen ? "Cancel" : "Publish Announcement"}
              onPress={()=>setAnnouncementOpen(open=>!open)}
            />
          )}
        </View>
        {!!annStatus && <Text style={styles.meta}>{annStatus}</Text>}
        {canAnnounce && announcementOpen && (
          <View style={styles.formBox}>
            <TextInput
              style={styles.input}
              value={annTitle}
              onChangeText={setAnnTitle}
              placeholder="Announcement title"
            />
            <TextInput
              style={[styles.input,styles.textarea]}
              multiline
              value={annBody}
              onChangeText={setAnnBody}
              placeholder="Write newsroom announcement..."
            />
            <View style={styles.actions}>
              {(["normal","high","urgent"] as const).map(level=>(
                <Pressable
                  key={level}
                  style={[styles.chip,annPriority===level && styles.chipActive]}
                  onPress={()=>setAnnPriority(level)}
                >
                  <Text style={[styles.chipText,annPriority===level && styles.chipTextActive]}>{level.toUpperCase()}</Text>
                </Pressable>
              ))}
              <Pressable
                style={[styles.chip,annRequiresAck && styles.chipActive]}
                onPress={()=>setAnnRequiresAck(value=>!value)}
              >
                <Text style={[styles.chipText,annRequiresAck && styles.chipTextActive]}>
                  {annRequiresAck ? "ACK REQUIRED" : "OPTIONAL ACK"}
                </Text>
              </Pressable>
              <Pressable style={styles.primaryBtn} onPress={()=>void publishAnnouncement()}>
                <Text style={styles.primaryBtnText}>Send Notice</Text>
              </Pressable>
            </View>
          </View>
        )}
        {(announcements.data ?? []).length===0 ? (
          <Text style={styles.empty}>No active newsroom announcements.</Text>
        ) : (announcements.data ?? []).map(notice=>(
          <View style={styles.row} key={notice.id}>
            <View style={styles.copy}>
              <Text style={styles.itemTitle}>{notice.priority.toUpperCase()} · {notice.title}</Text>
              <Text style={styles.muted}>{notice.body}</Text>
              <Text style={styles.meta}>{notice.audienceScope.toUpperCase()} · {notice.requiresAck ? "ACK REQUIRED" : "INFO"} · {notice.publishedAt}</Text>
            </View>
          </View>
        ))}
      </View>

      <View style={styles.panel} testID="studio-inbox-direct-threads">
        <Text style={styles.title}>Direct &amp; General Staff Threads</Text>
        <Text style={styles.muted}>Scoped 1:1 / small-group internal staff discussions via nr_threads (general).</Text>
        <View style={styles.formBox}>
          <TextInput
            style={styles.input}
            value={directTitle}
            onChangeText={setDirectTitle}
            placeholder="New direct staff discussion topic..."
          />
          <Pressable style={styles.primaryBtn} onPress={()=>void startDirectThread()}>
            <Text style={styles.primaryBtnText}>Start Direct Thread</Text>
          </Pressable>
          {!!directStatus && <Text style={styles.meta}>{directStatus}</Text>}
        </View>
        {(directThreads.data ?? []).length===0 ? (
          <Text style={styles.empty}>No direct staff threads yet.</Text>
        ) : (directThreads.data ?? []).map(thread=>(
          <View style={styles.row} key={thread.id}>
            <View style={styles.copy}>
              <Text style={styles.itemTitle}>{thread.title}</Text>
              <Text style={styles.meta}>{thread.priority.toUpperCase()} · {thread.status.toUpperCase()} · {thread.updatedAt}</Text>
            </View>
            <Action
              label={activeDirectThreadId===thread.id ? "Hide Thread" : "Open Thread"}
              onPress={()=>setActiveDirectThreadId(cur=>cur===thread.id ? null : thread.id)}
            />
          </View>
        ))}
        {activeDirectThreadId && (
          <View style={styles.threadBox}>
            <StudioThreadPanel threadId={activeDirectThreadId} />
          </View>
        )}
      </View>
    </View>
  );
}

function Metric({label,value}:{label:string;value:number}){
  return <View style={styles.metric}><Text style={styles.metricLabel}>{label}</Text><Text style={styles.metricValue}>{value}</Text></View>;
}

function Action({label,onPress}:{label:string;onPress:()=>void}){
  return <Pressable style={styles.action} onPress={onPress}><Text style={styles.actionText}>{label}</Text></Pressable>;
}

const styles=StyleSheet.create({
  wrap:{gap:spacing.lg},
  metrics:{flexDirection:"row",flexWrap:"wrap",gap:spacing.sm},
  metric:{minWidth:150,flexGrow:1,borderWidth:1,borderColor:colors.border,borderRadius:radius.md,padding:spacing.lg,backgroundColor:"#FFFFFF"},
  metricLabel:{fontSize:10,fontWeight:"900",color:colors.inkMuted,textTransform:"uppercase"},
  metricValue:{fontSize:26,fontWeight:"900",color:colors.ink,marginTop:4},
  panel:{borderWidth:1,borderColor:colors.border,borderRadius:radius.md,padding:spacing.lg,gap:spacing.md,backgroundColor:"#FFFFFF"},
  title:{fontSize:20,fontWeight:"900",color:colors.ink},
  muted:{fontSize:12,lineHeight:18,color:colors.inkMuted},
  error:{fontSize:12,lineHeight:18,color:colors.warning,fontWeight:"800"},
  empty:{fontSize:13,color:colors.inkMuted,paddingVertical:spacing.lg},
  row:{borderTopWidth:1,borderTopColor:colors.border,paddingTop:spacing.md,flexDirection:"row",gap:spacing.md,alignItems:"center",justifyContent:"space-between",flexWrap:"wrap"},
  copy:{flex:1,minWidth:220,gap:3},
  itemTitle:{fontSize:13,fontWeight:"900",color:colors.ink},
  meta:{fontSize:10,fontWeight:"700",color:colors.inkMuted},
  actions:{flexDirection:"row",gap:spacing.sm,flexWrap:"wrap"},
  action:{minHeight:38,justifyContent:"center",paddingHorizontal:12,borderWidth:1,borderColor:colors.border,borderRadius:radius.sm},
  actionText:{fontSize:11,fontWeight:"900",color:colors.blue},
  sectionHeader:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",gap:spacing.md,flexWrap:"wrap"},
  formBox:{borderTopWidth:1,borderTopColor:colors.border,paddingTop:spacing.md,gap:spacing.sm},
  input:{borderWidth:1,borderColor:colors.border,borderRadius:radius.sm,paddingHorizontal:12,paddingVertical:8,fontSize:13,color:colors.ink,backgroundColor:"#FFFFFF"},
  textarea:{minHeight:84,textAlignVertical:"top"},
  chip:{borderWidth:1,borderColor:colors.border,borderRadius:radius.sm,paddingHorizontal:10,paddingVertical:6,backgroundColor:"#F8FAFC"},
  chipActive:{backgroundColor:colors.blue,borderColor:colors.blue},
  chipText:{fontSize:11,fontWeight:"800",color:colors.ink},
  chipTextActive:{color:"#FFFFFF"},
  primaryBtn:{backgroundColor:colors.blue,borderRadius:radius.sm,paddingHorizontal:14,paddingVertical:9,alignSelf:"flex-start"},
  primaryBtnText:{fontSize:12,fontWeight:"800",color:"#FFFFFF"},
  threadBox:{borderTopWidth:1,borderTopColor:colors.border,paddingTop:spacing.md}
});
