import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import { Chip, Page, PolicyLinks, Section, SectionHeader } from "../src/ui/Layout";
import { parseAccountCallback } from "../src/growth/deepLinks";
import { services } from "../src/services";
import { layout, radius, spacing } from "../src/theme/tokens";
import { useAppearance } from "../src/theme/AppearanceProvider";

type Mode = "sign-in" | "register" | "recovery" | "new-password";

export default function AccountAccessScreen(){
  const router=useRouter();
  const { palette }=useAppearance();
  const [mode,setMode]=useState<Mode>("sign-in");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [displayName,setDisplayName]=useState("");
  const [status,setStatus]=useState("");
  const consumedCallbacks=useRef(new Set<string>());
  const inviteOnboarding=useRef(false);

  const validEmail=email.trim().includes("@");
  const strongEnough=password.length>=8;

  useEffect(()=>{
    let active=true;

    const consume=async(url:string|null)=>{
      const callback=parseAccountCallback(url);
      // Callback codes are one-time: a second attempt would overwrite the result.
      if(!url || !callback || consumedCallbacks.current.has(url)) return;
      consumedCallbacks.current.add(url);
      const result=await services.auth.handleAuthCallback(url);
      if(!active) return;
      setStatus(result.message);

      if(result.status==="success"){
        if(callback.mode==="owner-activation"){
          const ownerResult=await services.newsroomStaff.bootstrapOwner();
          if(!active) return;
          if(!ownerResult.success){
            setStatus(ownerResult.error ?? "Owner activation could not be completed after email verification.");
            return;
          }
          setStatus("Owner email confirmed. Publisher / Owner activation completed.");
          router.replace("/studio" as never);
          return;
        }
        if(callback.mode==="recovery" || callback.mode==="invite"){
          inviteOnboarding.current=callback.mode==="invite";
          setMode("new-password");
          setPassword("");
          if(callback.mode==="invite"){
            setStatus("Invitation verified. Set a password for your HealthTimes staff account.");
          }
        }else{
          inviteOnboarding.current=false;
          setMode("sign-in");
        }
      }
    };

    void Linking.getInitialURL().then(consume);
    // On web this event fires for every window "message", which would re-run the
    // one-time auth callback and owner bootstrap. Web callbacks arrive as page loads.
    const subscription=Platform.OS==="web" ? null : Linking.addEventListener("url",({url})=>{ void consume(url); });

    return ()=>{
      active=false;
      subscription?.remove();
    };
  },[router]);

  const submit=async()=>{
    setStatus("");

    if(mode==="new-password"){
      if(!strongEnough){
        setStatus("New password must be at least 8 characters.");
        return;
      }
      const result=await services.auth.completePasswordReset(password);
      setStatus(result.message);
      if(result.status==="success"){
        setPassword("");
        if(inviteOnboarding.current){
          inviteOnboarding.current=false;
          router.replace("/studio" as never);
        }else{
          setMode("sign-in");
        }
      }
      return;
    }

    if(!validEmail){
      setStatus("Enter a valid email address.");
      return;
    }

    if(mode==="recovery"){
      const result=await services.auth.requestPasswordReset(email.trim());
      setStatus(result.message);
      return;
    }

    if(!strongEnough){
      setStatus("Password must be at least 8 characters.");
      return;
    }

    const result=mode==="sign-in"
      ? await services.auth.signInWithPassword(email.trim(),password)
      : await services.auth.registerReader(email.trim(),password,displayName);
    setStatus(result.message);

    if(result.status==="success" && mode==="sign-in"){
      const snap=await services.authorization.getSnapshot();
      if(snap?.status==="authorized"){
        router.replace("/studio" as never);
      }
    }
  };

  const resend=async()=>{
    if(!validEmail){
      setStatus("Enter the account email first.");
      return;
    }
    const result=await services.auth.resendVerification(email.trim());
    setStatus(result.message);
  };

  const title=
    mode==="sign-in" ? "Sign in" :
    mode==="register" ? "Create reader account" :
    mode==="recovery" ? "Password recovery" :
    "Set a new password";

  const inputStyle=[styles.input,{borderColor:palette.border,color:palette.ink,backgroundColor:palette.paper}];

  return (
    <Page title="Account Access">
      <Text style={[styles.lede,{color:palette.inkMuted}]}>Reader identity is available across the shared app source. Staff authority remains a separate server-issued capability layer.</Text>

      <Section>
        <View style={styles.tabs}>
          <Chip active={mode==="sign-in"} onPress={()=>setMode("sign-in")}>Sign in</Chip>
          <Chip active={mode==="register"} onPress={()=>setMode("register")}>Create reader account</Chip>
          <Chip active={mode==="recovery" || mode==="new-password"} onPress={()=>setMode("recovery")}>Reset password</Chip>
        </View>
      </Section>

      <Section>
        <SectionHeader title={title} eyebrow="READER IDENTITY" />
        <View style={styles.form}>
          {mode==="register" && (
            <TextInput
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="Display name"
              placeholderTextColor={palette.inkMuted}
              autoComplete="name"
              style={inputStyle}
              accessibilityLabel="Display name"
            />
          )}

          {mode!=="new-password" && (
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Email address"
              placeholderTextColor={palette.inkMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              style={inputStyle}
              accessibilityLabel="Email address"
            />
          )}

          {(mode==="sign-in" || mode==="register" || mode==="new-password") && (
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder={mode==="new-password" ? "New password" : "Password"}
              placeholderTextColor={palette.inkMuted}
              secureTextEntry
              autoComplete={mode==="sign-in" ? "current-password" : "new-password"}
              style={inputStyle}
              accessibilityLabel={mode==="new-password" ? "New password" : "Password"}
            />
          )}

          <Pressable accessibilityRole="button" style={[styles.primary,{backgroundColor:palette.blue}]} onPress={()=>void submit()}>
            <Text style={[styles.primaryText,{color:palette.paper}]}>
              {mode==="sign-in" ? "Sign in" :
               mode==="register" ? "Create account" :
               mode==="recovery" ? "Request reset" :
               "Set new password"}
            </Text>
          </Pressable>

          {mode==="register" && (
            <Pressable accessibilityRole="button" style={styles.secondary} onPress={()=>void resend()}>
              <Text style={[styles.secondaryText,{color:palette.blue}]}>Resend verification email</Text>
            </Pressable>
          )}

          {!!status && <Text accessibilityLiveRegion="polite" style={[styles.status,{color:palette.inkMuted}]}>{status}</Text>}
          <PolicyLinks />
        </View>
      </Section>

      <Section>
        <View style={[styles.security,{borderLeftColor:palette.blue}]}>
          <Text style={[styles.securityTitle,{color:palette.ink}]}>Newsroom Staff & Studio Access</Text>
          <Text style={[styles.securityText,{color:palette.inkMuted}]}>Staff and Owner privileges require server-issued capability credentials. If you are an authorized newsroom staff member or Publisher / Owner, you can jump directly into Studio or activate your account:</Text>
          <View style={{flexDirection:"row",gap:spacing.md,marginTop:spacing.sm,flexWrap:"wrap"}}>
            <Pressable accessibilityRole="button" onPress={()=>router.push("/studio" as never)} style={[styles.primary,{backgroundColor:"#102A3F"}]}>
              <Text style={[styles.primaryText,{color:"#70D1D1"}]}>Open Newsroom Studio →</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={()=>router.push("/studio/activate" as never)} style={[styles.primary,{backgroundColor:palette.paperMuted,borderWidth:1,borderColor:palette.border}]}>
              <Text style={[styles.primaryText,{color:palette.ink}]}>First Owner Activation →</Text>
            </Pressable>
          </View>
        </View>
      </Section>
    </Page>
  );
}

const styles=StyleSheet.create({
  lede:{fontSize:15,lineHeight:23,maxWidth:760,marginTop:spacing.sm},
  tabs:{flexDirection:"row",flexWrap:"wrap",gap:spacing.sm},
  form:{maxWidth:560,gap:spacing.md},
  input:{minHeight:52,borderWidth:1,borderRadius:radius.md,paddingHorizontal:spacing.lg,fontSize:16},
  primary:{minHeight:layout.touchMin,alignSelf:"flex-start",justifyContent:"center",paddingHorizontal:18,borderRadius:radius.sm},
  primaryText:{fontWeight:"900"},
  secondary:{minHeight:layout.touchMin,alignSelf:"flex-start",justifyContent:"center"},
  secondaryText:{fontWeight:"800"},
  status:{fontSize:13,lineHeight:20},
  security:{borderLeftWidth:4,paddingLeft:spacing.lg,gap:spacing.sm,maxWidth:720},
  securityTitle:{fontSize:17,fontWeight:"900"},
  securityText:{fontSize:14,lineHeight:22}
});
