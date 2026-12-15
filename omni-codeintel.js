/* Omni code intelligence — shared validators, Roblox knowledge, constraint checks.
   No network calls. Everything here is deterministic and browser-safe. */

export const ROBLOX_SERVICES = new Set([
  'Workspace', 'Players', 'Lighting', 'MaterialService', 'ReplicatedFirst', 'ReplicatedStorage',
  'ServerScriptService', 'ServerStorage', 'StarterGui', 'StarterPack', 'StarterPlayer', 'Teams',
  'SoundService', 'Chat', 'TextChatService', 'LocalizationService', 'TestService', 'ScriptContext',
  'RunService', 'UserInputService', 'ContextActionService', 'GuiService', 'HapticService', 'VRService',
  'TweenService', 'Debris', 'CollectionService', 'PathfindingService', 'PhysicsService',
  'DataStoreService', 'MemoryStoreService', 'MessagingService', 'TeleportService', 'MarketplaceService',
  'HttpService', 'PolicyService', 'BadgeService', 'GroupService', 'InsertService', 'AssetService',
  'ContentProvider', 'SocialService', 'Stats', 'LogService', 'AnalyticsService', 'ProximityPromptService',
  'TextService', 'TouchInputService', 'VoiceChatService', 'AdService', 'GamePassService', 'FriendService',
  'NotificationService', 'Selection', 'ChangeHistoryService', 'StudioService', 'PluginGuiService',
  'PluginManager', 'KeyframeSequenceProvider', 'AvatarCreationService', 'AvatarEditorService',
  'NetworkClient', 'NetworkServer', 'CookiesService', 'ExperienceAuthService', 'LuaWebService'
]);

export const ROBLOX_CLASSES = new Set([
  'Part', 'MeshPart', 'WedgePart', 'CornerWedgePart', 'TrussPart', 'SpawnLocation', 'Seat', 'VehicleSeat',
  'Humanoid', 'HumanoidRootPart', 'Model', 'Folder', 'ScreenGui', 'SurfaceGui', 'BillboardGui', 'Frame',
  'TextLabel', 'TextButton', 'TextBox', 'ImageLabel', 'ImageButton', 'ScrollingFrame', 'ViewportFrame',
  'UIListLayout', 'UIGridLayout', 'UIPadding', 'UICorner', 'UIStroke', 'UIScale', 'UIAspectRatioConstraint',
  'RemoteEvent', 'RemoteFunction', 'BindableEvent', 'BindableFunction', 'ModuleScript', 'Script', 'LocalScript',
  'Tool', 'Handle', 'Camera', 'Sound', 'SoundGroup', 'Attachment', 'HingeConstraint', 'Motor6D',
  'WeldConstraint', 'Weld', 'AlignPosition', 'AlignOrientation', 'LinearVelocity', 'AngularVelocity',
  'VectorForce', 'BodyVelocity', 'BodyGyro', 'BodyPosition', 'RaycastParams', 'OverlapParams',
  'ParticleEmitter', 'Beam', 'Trail', 'PointLight', 'SpotLight', 'SurfaceLight', 'Decal', 'Texture',
  'Animation', 'Animator', 'AnimationTrack', 'ProximityPrompt', 'ClickDetector', 'Highlight', 'Atmosphere',
  'Sky', 'BloomEffect', 'BlurEffect', 'ColorCorrectionEffect', 'SunRaysEffect', 'DepthOfFieldEffect',
  'Terrain', 'Player', 'Backpack', 'PlayerGui', 'StarterGear', 'CharacterMesh', 'Accessory', 'Hat',
  'Shirt', 'Pants', 'ShirtGraphic', 'HumanoidDescription', 'Dialog', 'DialogChoice', 'NumberValue',
  'StringValue', 'BoolValue', 'IntValue', 'ObjectValue', 'Color3Value', 'Vector3Value', 'CFrameValue',
  'BrickColorValue', 'Configuration', 'DataStore', 'GlobalDataStore', 'OrderedDataStore', 'DataStoreOptions',
  'Tween', 'RaycastResult', 'PathWaypoint', 'Path', 'TerrainRegion', 'Region3', 'Region3int16',
  'Vector3', 'Vector2', 'CFrame', 'Color3', 'BrickColor', 'UDim', 'UDim2', 'Rect', 'NumberSequence',
  'NumberSequenceKeypoint', 'ColorSequence', 'ColorSequenceKeypoint', 'TweenInfo', 'PhysicalProperties',
  'Fires', 'Smoke', 'Sparkles', 'Fire', 'ForceField', 'Explosion', 'Handles', 'ArcHandles',
  'SelectionBox', 'SelectionSphere', 'SurfaceSelection', 'AudioPlayer', 'AudioDeviceInput', 'Wire',
  'Motor', 'Motor6D', 'Rotate', 'RotateP', 'RotateV', 'Glue', 'Snap', 'Hinge', 'ManualWeld',
  'FlagStand', 'Flag', 'VehicleController', 'VehicleWheel', 'SkateboardPlatform', 'Platform'
]);

export const ROBLOX_ENUMS = {
  KeyCode: ['A','B','C','D','E','F','G','H','I','J','K','L','M','N','O','P','Q','R','S','T','U','V','W','X','Y','Z','Zero','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Space','Return','Tab','Escape','Backspace','Delete','LeftShift','RightShift','LeftControl','RightControl','LeftAlt','RightAlt','Up','Down','Left','Right','Insert','Home','End','PageUp','PageDown','F1','F2','F3','F4','F5','F6','F7','F8','F9','F10','F11','F12'],
  UserInputType: ['MouseButton1','MouseButton2','MouseButton3','MouseMovement','MouseWheel','Touch','Keyboard','Gamepad1','Gamepad2','Gamepad3','Gamepad4','Focus','TextInput'],
  HumanoidStateType: ['Running','Jumping','Freefall','FallingDown','Climbing','Seated','GettingUp','Dead','Physics','PlatformStanding','Ragdoll','Swimming','Flying','Landed','StrafingNoPhysics'],
  Material: ['Plastic','SmoothPlastic','Neon','Wood','WoodPlanks','Marble','Slate','Concrete','Granite','Brick','Pebble','Cobblestone','Rock','Sandstone','Basalt','CrackedLava','Limestone','Pavement','CorrodedMetal','DiamondPlate','Foil','Metal','Grass','LeafyGrass','Sand','Fabric','Snow','Ice','Glass','ForceField','Water','Asphalt','Cardboard','Carpet','CeramicTiles','ClayRoofTiles','Fabric','Glacier','Ground','Mud','Plaster','Rubber','Salt','SmoothPlastic'],
  EasingStyle: ['Linear','Sine','Back','Quad','Quart','Quint','Bounce','Elastic','Exponential','Circular','Cubic'],
  EasingDirection: ['In','Out','InOut'],
  PartType: ['Ball','Block','Cylinder','Wedge','CornerWedge'],
  RaycastFilterType: ['Exclude','Include'],
  RunContext: ['Legacy','Server','Client','Plugin'],
  NormalId: ['Front','Back','Top','Bottom','Left','Right'],
  ScaleType: ['Stretch','Slice','Tile','Fit'],
  TextXAlignment: ['Left','Center','Right'],
  TextYAlignment: ['Top','Center','Bottom'],
  Font: ['Legacy','Arial','ArialBold','SourceSans','SourceSansBold','SourceSansSemibold','SourceSansLight','SourceSansItalic','Bodoni','Garamond','Cartoon','Code','Highway','SciFi','Arcade','Fantasy','Antique','Gotham','GothamMedium','GothamBold','GothamBlack','AmaticSC','Bangers','Creepster','DenkOne','Fondamento','FredokaOne','GrenzeGotisch','IndieFlower','JosefinSans','Jura','Kalam','LuckiestGuy','Merriweather','Michroma','Nunito','Oswald','PatrickHand','PermanentMarker','Roboto','RobotoCondensed','RobotoMono','Sarpanch','SpecialElite','TitilliumWeb','Ubuntu'],
  HighlightDepthMode: ['AlwaysOnTop','Occluded'],
  ProximityPromptStyle: ['Default','Custom']
};

export const ROBLOX_RULES = `Roblox/Luau rules you must follow:
- Client scripts are LocalScripts under StarterPlayerScripts or StarterGui; server scripts are Scripts under ServerScriptService. ModuleScripts go in ReplicatedStorage when shared.
- Use game:GetService("Name") for services. Never invent services, classes, properties, methods, or enums.
- Client/server communication: RemoteEvent:FireServer/OnServerEvent and RemoteFunction:InvokeServer/OnServerInvoke. Validate every argument on the server and never trust the client.
- Use task.wait/task.spawn/task.delay instead of wait/spawn/delay.
- Parent new instances explicitly: local p = Instance.new("Part"); p.Parent = workspace.
- DataStores only on the server, wrapped in pcall, keyed per player with retry/backoff. Never store a player object.
- Use WaitForChild for things that may not be replicated yet. Character parts come from character:WaitForChild("HumanoidRootPart").
- Animate characters with the Animator: humanoid:WaitForChild("Animator"):LoadAnimation(animation), not Humanoid:LoadAnimation.
- Use UserInputService/ContextActionService for input, TweenService for tweens, CollectionService for tagging, and PhysicsService for collision groups.
- State the exact Studio location and script type for every file you produce.`;

export const CODE_RULES = `Coding rules:
- Read the request and any existing code before changing it. Preserve working behavior unless the user asks to remove it.
- Return complete, runnable code, not fragments. Use fenced blocks with the correct language tag.
- For multi-file projects, return one fenced block per file and name the path in a short heading or omni-project JSON when the workspace needs it.
- Debugging: identify the specific defect, explain why it fails, then give the corrected code. Do not guess at errors you have not located.
- Never claim code was run, compiled, or tested unless that actually happened. Say what was and was not verified.
- State expected output as a prediction ("this should print 15"), never as something you observed.
- For Roblox, prefer Luau, correct services and script types, and never invent API.`;

export function looksRoblox(text) {
  return /\b(?:roblox|luau|studio|datastore|remotevent|remotefunction|screengui|humanoid|workspace|startergui|serverstorage|replicatedstorage|module ?script|localscript|server ?script|part|brick|r6|r15)\b/i.test(String(text || ''));
}

export function robloxContextFor(text) {
  if (!looksRoblox(text)) return '';
  return ROBLOX_RULES;
}

/* ---------------- code block extraction ---------------- */

const LANG_ALIASES = {
  js: 'javascript', javascript: 'javascript', mjs: 'javascript', cjs: 'javascript', jsx: 'javascript',
  ts: 'typescript', typescript: 'typescript', tsx: 'typescript',
  luau: 'luau', lua: 'lua', roblox: 'luau',
  py: 'python', python: 'python', python3: 'python',
  html: 'html', htm: 'html', xml: 'html',
  css: 'css', scss: 'css',
  json: 'json', jsonc: 'json',
  sh: 'bash', bash: 'bash', zsh: 'bash', shell: 'bash',
  sql: 'sql', md: 'markdown', markdown: 'markdown'
};

export function normalizeLanguage(lang) {
  const l = String(lang || '').toLowerCase().trim().replace(/^language-/, '');
  return LANG_ALIASES[l] || l || 'text';
}

export function extractCodeBlocks(text) {
  const src = String(text || '');
  const out = [];
  const re = /```([a-zA-Z0-9+#._-]*)[ \t]*\r?\n([\s\S]*?)```/g;
  let m;
  while ((m = re.exec(src))) {
    out.push({
      lang: normalizeLanguage(m[1]),
      code: m[2],
      start: m.index,
      end: m.index + m[0].length
    });
  }
  if (!out.length) {
    const bare = src.match(/(?:^|\n)((?:local |function |const |let |var |def |class |import |public |private |#include)[\s\S]{40,})$/);
    if (bare) out.push({ lang: 'text', code: bare[1].trim(), start: bare.index, end: src.length });
  }
  return out;
}

export function stripCodeBlocks(text) {
  return String(text || '').replace(/```[a-zA-Z0-9+#._-]*[ \t]*\r?\n[\s\S]*?```/g, ' ').replace(/\s+/g, ' ').trim();
}

/* ---------------- helpers ---------------- */

function lineOf(src, index) {
  let n = 1;
  for (let i = 0; i < index && i < src.length; i++) if (src.charCodeAt(i) === 10) n++;
  return n;
}

function diag(severity, message, line) {
  return { severity, message, line: line || null };
}

function levenshtein(a, b) {
  a = String(a || ''); b = String(b || '');
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

function nearest(word, list) {
  let best = null, bestD = 99;
  for (const w of list) {
    const d = levenshtein(word.toLowerCase(), w.toLowerCase());
    if (d < bestD) { bestD = d; best = w; }
  }
  return bestD <= 2 ? best : null;
}


const ROBLOX_COMMON_MEMBERS = new Set([
  'Parent','Name','ClassName','Archivable','Destroy','Clone','FindFirstChild','FindFirstChildOfClass','FindFirstChildWhichIsA',
  'FindFirstAncestor','FindFirstAncestorOfClass','FindFirstAncestorWhichIsA','WaitForChild','GetChildren','GetDescendants',
  'IsA','IsDescendantOf','GetAttribute','SetAttribute','GetAttributes','GetPropertyChangedSignal','GetFullName',
  'Changed','ChildAdded','ChildRemoved','DescendantAdded','DescendantRemoving','AncestryChanged','Destroying','AttributeChanged',
  'ClearAllChildren','GetPivot','SetPivot','PivotTo','GetBoundingBox','GetExtentsSize','MoveTo'
]);

const ROBLOX_PROPS = {
  Part: ['Position','Size','CFrame','Orientation','Anchored','CanCollide','CanTouch','CanQuery','Transparency','Color','BrickColor','Material','Reflectance','CastShadow','Massless','Locked','Velocity','AssemblyLinearVelocity','AssemblyAngularVelocity','AssemblyMass','AssemblyCenterOfMass','RootPart','CenterOfMass','CollisionGroup','CustomPhysicalProperties','Elasticity','Friction','TopSurface','BottomSurface','LeftSurface','RightSurface','FrontSurface','BackSurface','Shape','Touched','TouchEnded'],
  MeshPart: ['MeshId','TextureID','MeshSize','DoubleSided','RenderFidelity','CollisionFidelity'],
  Humanoid: ['Health','MaxHealth','WalkSpeed','JumpPower','JumpHeight','UseJumpPower','HipHeight','DisplayName','MoveDirection','FacingDirection','FloorMaterial','Sit','PlatformStand','AutoRotate','AutoJumpEnabled','CameraOffset','Died','HealthChanged','StateChanged','MoveTo','TakeDamage','EquipTool','UnequipTools','LoadAnimation','GetState','ChangeState','GetPlayingAnimationTracks','ApplyDescription','GetAppliedDescription','Jump','Move','SetStateEnabled','AddAccessory','RemoveAccessory'],
  ScreenGui: ['Enabled','ResetOnSpawn','IgnoreGuiInset','ZIndexBehavior','DisplayOrder','OnTopOfCoreBlur','ClipToDeviceSafeArea','SafeAreaCompatibility','ScreenInsets'],
  Frame: ['BackgroundColor3','BackgroundTransparency','BorderColor3','BorderSizePixel','BorderMode','Position','Size','AnchorPoint','Visible','ClipsDescendants','ZIndex','LayoutOrder','Rotation','AutomaticSize','Active','Selectable','Draggable','Style'],
  TextLabel: ['Text','TextColor3','TextTransparency','TextSize','Font','FontFace','TextScaled','TextWrapped','TextXAlignment','TextYAlignment','RichText','LineHeight','MaxVisibleGraphemes','TextStrokeColor3','TextStrokeTransparency','BackgroundColor3','BackgroundTransparency','Size','Position','AnchorPoint','Visible','ZIndex','LayoutOrder','Rotation','AutomaticSize'],
  TextButton: ['Text','TextColor3','TextSize','Font','TextScaled','TextWrapped','AutoButtonColor','Modal','Selected','Interactable','Activated','MouseButton1Click','MouseButton1Down','MouseButton1Up','MouseEnter','MouseLeave','BackgroundColor3','Size','Position','Visible','ZIndex'],
  TextBox: ['Text','PlaceholderText','ClearTextOnFocus','MultiLine','TextEditable','TextColor3','TextSize','Font','TextScaled','TextWrapped','FocusLost','Focused','ReturnPressedFromOnScreenKeyboard'],
  ImageLabel: ['Image','ImageColor3','ImageTransparency','ScaleType','SliceCenter','TileSize','ResampleMode'],
  ImageButton: ['Image','ImageColor3','ImageTransparency','ScaleType','SliceCenter','TileSize','ResampleMode','MouseButton1Click','Activated'],
  ScrollingFrame: ['CanvasSize','CanvasPosition','ScrollBarThickness','ScrollBarImageColor3','ScrollingDirection','ScrollBarImageTransparency','AutomaticCanvasSize','ElasticBehavior','HorizontalScrollBarInset','VerticalScrollBarInset'],
  RemoteEvent: ['FireServer','FireClient','FireAllClients','OnServerEvent','OnClientEvent'],
  RemoteFunction: ['InvokeServer','InvokeClient','OnServerInvoke','OnClientInvoke'],
  BindableEvent: ['Fire','Event'],
  BindableFunction: ['Invoke','OnInvoke'],
  DataStore: ['GetAsync','SetAsync','UpdateAsync','IncrementAsync','RemoveAsync','GetSortedAsync','ListKeysAsync','GetVersionAsync','RemoveVersionAsync','OnUpdate'],
  GlobalDataStore: ['GetAsync','SetAsync','UpdateAsync','IncrementAsync','RemoveAsync','GetSortedAsync','ListKeysAsync','GetVersionAsync','RemoveVersionAsync','OnUpdate'],
  OrderedDataStore: ['GetSortedAsync','GetAsync','SetAsync','RemoveAsync','IncrementAsync'],
  Tool: ['Activated','Deactivated','Equipped','Unequipped','CanBeDropped','RequiresHandle','ToolTip','TextureId','Grip','GripPos','GripForward','GripRight','GripUp','ManualActivationOnly'],
  VehicleSeat: ['Occupant','Steer','Throttle','MaxSpeed','Torque','TurnSpeed','HeadsUpDisplay','Occupant','Weld','DisableHopSit','AreHingesDetected'],
  Seat: ['Occupant','Disabled','HeadsUpDisplay'],
  Model: ['PrimaryPart','WorldPivot','GetPivot','SetPivot','PivotTo','GetBoundingBox','GetExtentsSize','MoveTo','ScaleTo','GetScale','BreakJoints','MakeJoints'],
  Camera: ['CFrame','Focus','FieldOfView','CameraType','CameraSubject','ViewportSize','ScreenPointToRay','ViewportPointToRay','WorldToScreenPoint','WorldToViewportPoint'],
  Sound: ['SoundId','Volume','Pitch','Looped','Playing','Play','Stop','Pause','Resume','Played','Ended','Loaded','TimePosition','TimeLength','RollOffMode','RollOffMinDistance','RollOffMaxDistance','SoundGroup','PlaybackSpeed'],
  Lighting: ['Ambient','OutdoorAmbient','Brightness','ClockTime','GeographicLatitude','FogColor','FogEnd','FogStart','GlobalShadows','EnvironmentDiffuseScale','EnvironmentSpecularScale','ExposureCompensation','ShadowSoftness'],
  Attachment: ['Position','Orientation','CFrame','WorldPosition','WorldCFrame','Axis','SecondaryAxis','Visible','Parent'],
  HingeConstraint: ['Attachment0','Attachment1','ActuatorType','AngularVelocity','MotorMaxAcceleration','MotorMaxTorque','LimitsEnabled','UpperAngle','LowerAngle','ServoMaxTorque','TargetAngle','Radius','Visible'],
  Motor6D: ['Part0','Part1','C0','C1','Transform','CurrentAngle','MaxVelocity','DesiredAngle'],
  WeldConstraint: ['Part0','Part1','Enabled','Active'],
  AlignPosition: ['Attachment0','Attachment1','Mode','MaxForce','MaxVelocity','Responsiveness','ApplyAtCenterOfMass','RigidityEnabled','Position','Enabled'],
  AlignOrientation: ['Attachment0','Attachment1','Mode','MaxTorque','MaxAngularVelocity','Responsiveness','RigidityEnabled','CFrame','Enabled'],
  LinearVelocity: ['Attachment0','VectorVelocity','MaxForce','RelativeTo','VelocityConstraintMode','LineDirection','LineVelocity','PlaneVelocity','PrimaryTangentAxis','SecondaryTangentAxis','Enabled'],
  AngularVelocity: ['Attachment0','AngularVelocity','MaxTorque','RelativeTo','Enabled'],
  VectorForce: ['Attachment0','Force','RelativeTo','ApplyAtCenterOfMass','Enabled'],
  ParticleEmitter: ['Texture','Rate','Lifetime','Speed','Size','Color','Transparency','EmissionDirection','SpreadAngle','Acceleration','Drag','Enabled','LightEmission','LightInfluence','ZOffset','Rotation','RotSpeed'],
  Beam: ['Attachment0','Attachment1','CurveSize0','CurveSize1','Width0','Width1','Texture','Color','Transparency','Segments','Enabled','LightEmission','FaceCamera'],
  Trail: ['Attachment0','Attachment1','Lifetime','MinLength','Texture','TextureMode','Color','Transparency','WidthScale','Enabled','FaceCamera'],
  PointLight: ['Color','Brightness','Range','Shadows','Enabled'],
  SpotLight: ['Color','Brightness','Range','Angle','Face','Shadows','Enabled'],
  SurfaceLight: ['Color','Brightness','Range','Angle','Face','Shadows','Enabled'],
  ProximityPrompt: ['ActionText','ObjectText','HoldDuration','MaxActivationDistance','RequiresLineOfSight','KeyboardKeyCode','GamepadKeyCode','ClickablePrompt','Style','Triggered','TriggerEnded','Enabled','Exclusivity','UIOffset'],
  ClickDetector: ['MaxActivationDistance','CursorIcon','MouseClick','MouseHoverEnter','MouseHoverLeave','MouseIcon'],
  Highlight: ['Adornee','FillColor','FillTransparency','OutlineColor','OutlineTransparency','DepthMode','Enabled'],
  Player: ['Character','CharacterAdded','CharacterRemoving','UserId','Name','DisplayName','Team','TeamColor','Leaderstats','PlayerGui','Backpack','PlayerScripts','StarterGear','Camera','CameraMode','CameraMaxZoomDistance','CameraMinZoomDistance','DevCameraOcclusionMode','DevComputerCameraMode','DevComputerMovementMode','DevTouchCameraMode','DevTouchMovementMode','FollowUserId','HasVerifiedBadge','AccountAge','MembershipType','Kick','LoadCharacter','LoadCharacterWithHumanoidDescription','GetRankInGroup','GetRoleInGroup','IsInGroup','IsFriendsWith','IsBestFriendsWith','WaitForChild'],
  Players: ['PlayerAdded','PlayerRemoving','PlayerRemoved','GetPlayers','GetPlayerByUserId','GetPlayerFromCharacter','GetHumanoidDescriptionFromUserId','GetUserIdFromNameAsync','GetNameFromUserIdAsync','LocalPlayer','MaxPlayers','RespawnTime','CharacterAutoLoads','PlayerAdded','PlayerRemoving'],
  Backpack: ['ClearAllChildren'],
  PlayerGui: ['GetGuiObjectsAtPosition','ScreenGui'],
  Workspace: ['Gravity','FallenPartsDestroyHeight','StreamingEnabled','Terrain','CurrentCamera','DistributedGameTime','GetServerTimeNow','Raycast','Blockcast','Spherecast','FindPartOnRay','FindPartsInRegion3','GetRealPhysicsFPS'],
  RunService: ['Heartbeat','Stepped','RenderStepped','PreRender','PreAnimation','PreSimulation','PostSimulation','IsClient','IsServer','IsStudio','IsRunning','BindToRenderStep','UnbindFromRenderStep','bindToRenderStep','BindToHeartbeat','BindToStep'],
  TweenService: ['Create','GetValue','GetTweenInfo','SmoothDamp'],
  UserInputService: ['InputBegan','InputEnded','InputChanged','TouchStarted','TouchEnded','TouchMoved','JumpRequest','GetMouseLocation','GetFocusedTextBox','IsKeyDown','IsMouseButtonPressed','IsGamepadButtonDown','GetKeysPressed','GetMouseButtonsPressed','GetGamepadState','GetConnectedGamepads','GetDeviceType','MouseBehavior','MouseIconEnabled','MouseDeltaSensitivity','TouchEnabled','KeyboardEnabled','GamepadEnabled','VREnabled','AccelerometerEnabled','GyroscopeEnabled'],
  ContextActionService: ['BindAction','UnbindAction','BindActionAtPriority','BindActivate','UnbindActivate','GetButton','SetTitle','GetAllBoundActionInfo'],
  Tween: ['Play','Pause','Cancel','Completed','PlaybackState','TimePosition'],
  RaycastParams: ['new','FilterDescendantsInstances','FilterType','IgnoreWater','CollisionGroup','BruteForceAllSlow'],
  RaycastResult: ['Instance','Position','Normal','Material','Distance','Hit'],
  Animation: ['AnimationId','Name'],
  Animator: ['LoadAnimation','GetPlayingAnimationTracks','AnimationPlayed'],
  AnimationTrack: ['Play','Stop','Pause','AdjustSpeed','AdjustWeight','GetTimeOfDay','Length','Speed','TimePosition','Played','Stopped','KeyframeReached'],
  HumanoidDescription: ['Head','Torso','LeftArm','RightArm','LeftLeg','RightLeg','Shirt','Pants','BodyTypeScale','HeadScale','HeightScale','WidthScale','ProportionScale','HeadColor','TorsoColor','LeftArmColor','RightArmColor','LeftLegColor','RightLegColor']
};
ROBLOX_PROPS.MeshPart = ROBLOX_PROPS.MeshPart.concat(ROBLOX_PROPS.Part);
ROBLOX_PROPS.VehicleSeat = ROBLOX_PROPS.VehicleSeat.concat(ROBLOX_PROPS.Seat);
ROBLOX_PROPS.LocalScript = ['Source','Disabled','Enabled'];
ROBLOX_PROPS.Script = ['Source','Disabled','Enabled','RunContext'];
ROBLOX_PROPS.ModuleScript = ['Source','Disabled'];

/* ---------------- Luau / Lua ---------------- */

function stripLua(src) {
  let out = '';
  let i = 0;
  const s = String(src);
  const keepNewlines = (txt) => txt.replace(/[^\n]/g, ' ');
  while (i < s.length) {
    const c = s[i];
    if (c === '-' && s[i + 1] === '-') {
      const long = s.slice(i).match(/^--\[(=*)\[/);
      if (long) {
        const close = ']' + long[1] + ']';
        const end = s.indexOf(close, i + long[0].length);
        const stop = end < 0 ? s.length : end + close.length;
        out += keepNewlines(s.slice(i, stop));
        i = stop;
      } else {
        const end = s.indexOf('\n', i);
        const stop = end < 0 ? s.length : end;
        out += keepNewlines(s.slice(i, stop));
        i = stop;
      }
      continue;
    }
    const lm = s.slice(i).match(/^\[(=*)\[/);
    if (lm) {
      const close = ']' + lm[1] + ']';
      const end = s.indexOf(close, i + lm[0].length);
      const stop = end < 0 ? s.length : end + close.length;
      out += keepNewlines(s.slice(i, stop));
      i = stop;
      continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < s.length) {
        if (s[j] === '\\') { j += 2; continue; }
        if (s[j] === c) { j++; break; }
        j++;
      }
      out += keepNewlines(s.slice(i, j));
      i = j;
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

export function validateLuau(code, opts) {
  const src = String(code || '');
  const diagnostics = [];
  if (!src.trim()) return { language: 'luau', ok: false, checkedBy: 'luau-structural', diagnostics: [diag('error', 'No code was provided.', 1)] };
  const clean = stripLua(src);
  const stack = [];
  const brackets = [];
  const tokens = clean.match(/[A-Za-z_][A-Za-z0-9_]*|\*\*|\.\.\.|\.\.|==|~=|<=|>=|\+=|-=|\*=|\/=|%=|\^=|\.\.=|::|[{}()\[\]]/g) || [];
  const lines = [];
  {
    const re = /[A-Za-z_][A-Za-z0-9_]*|\*\*|\.\.\.|\.\.|==|~=|<=|>=|\+=|-=|\*=|\/=|%=|\^=|\.\.=|::|[{}()\[\]]/g;
    let m;
    while ((m = re.exec(clean))) lines.push({ tok: m[0], index: m.index });
  }
  const push = (type, line) => stack.push({ type, line });
  const pop = (types, tok, line) => {
    for (let i = stack.length - 1; i >= 0; i--) {
      if (types.includes(stack[i].type)) {
        stack.splice(i, 1);
        return true;
      }
    }
    diagnostics.push(diag('error', 'Unexpected `' + tok + '` with no matching block opener.', line));
    return false;
  };
  lines.forEach(({ tok, index }) => {
    const line = lineOf(clean, index);
    if (tok === '{' || tok === '(' || tok === '[') brackets.push({ tok, line });
    else if (tok === '}' || tok === ')' || tok === ']') {
      const want = tok === '}' ? '{' : tok === ')' ? '(' : '[';
      const last = brackets.pop();
      if (!last || last.tok !== want) diagnostics.push(diag('error', 'Mismatched `' + tok + '`' + (last ? ' (opened with `' + last.tok + '` on line ' + last.line + ')' : ' with no opener') + '.', line));
    } else if (tok === 'function') push('function', line);
    else if (tok === 'if') push('if', line);
    else if (tok === 'for' || tok === 'while') push('loop', line);
    else if (tok === 'repeat') push('repeat', line);
    else if (tok === 'do') {
      const last = stack[stack.length - 1];
      if (!last || (last.type !== 'loop' && last.type !== 'function')) push('do', line);
      else last.hasDo = true;
    } else if (tok === 'then') {
      const last = stack[stack.length - 1];
      if (last && last.type === 'if') last.hasThen = true;
    } else if (tok === 'elseif' || tok === 'else') {
      if (!stack.some((x) => x.type === 'if')) diagnostics.push(diag('error', '`' + tok + '` used outside an if block.', line));
    } else if (tok === 'end') {
      pop(['function', 'if', 'loop', 'do'], 'end', line);
    } else if (tok === 'until') {
      pop(['repeat'], 'until', line);
    }
  });
  brackets.forEach((b) => diagnostics.push(diag('error', '`' + b.tok + '` opened on line ' + b.line + ' is never closed.', b.line)));
  stack.forEach((b) => diagnostics.push(diag('error', '`' + b.type + '` block opened on line ' + b.line + ' is missing `' + (b.type === 'repeat' ? 'until' : 'end') + '`.', b.line)));

  // Reject JSON accidentally pasted into a Lua block (a common failure mode).
  if (/--\s*omni-project/i.test(src)) {
    diagnostics.push(diag('error', 'This looks like an omni-project JSON block, but it is inside a Lua code block. Use a fenced block tagged `omni-project` containing strictly valid JSON, not Lua comments or triple-quoted strings.', lineOf(src, src.search(/--\s*omni-project/i))));
  }
  if (/"""|'''/.test(src)) {
    const at = src.search(/"""|'''/);
    diagnostics.push(diag('error', 'Lua/Luau does not support triple-quoted strings. Use a long string [[...]] or escape quotes with backslashes.', lineOf(src, at)));
  }
  {
    const jsonKey = /"[^"\n]{1,60}"\s*:/.exec(src);
    if (jsonKey) diagnostics.push(diag('error', 'JSON-style `"key": value` syntax is not valid Luau. Use `key = value` inside a table constructor.', lineOf(src, jsonKey.index)));
  }

  // API checks
  const serviceRe = /game\s*:\s*GetService\s*\(\s*["']([^"']+)["']\s*\)/g;
  let m;
  while ((m = serviceRe.exec(src))) {
    if (!ROBLOX_SERVICES.has(m[1])) {
      const near = nearest(m[1], ROBLOX_SERVICES);
      diagnostics.push(diag('error', 'Unknown service "' + m[1] + '".' + (near ? ' Did you mean "' + near + '"? Use game:GetService("' + near + '").' : ' Check the Roblox API reference; do not invent services.'), lineOf(src, m.index)));
    }
  }
  const classRe = /Instance\.new\s*\(\s*["']([^"']+)["']/g;
  while ((m = classRe.exec(src))) {
    if (!ROBLOX_CLASSES.has(m[1])) {
      const near = nearest(m[1], ROBLOX_CLASSES);
      diagnostics.push(diag('warning', 'Class "' + m[1] + '" is not in the bundled Roblox API snapshot.' + (near ? ' Did you mean "' + near + '"?' : ' Verify it exists before relying on it.'), lineOf(src, m.index)));
    }
  }
  const enumRe = /Enum\.([A-Za-z0-9_]+)\.([A-Za-z0-9_]+)/g;
  while ((m = enumRe.exec(src))) {
    const names = ROBLOX_ENUMS[m[1]];
    if (!names) {
      diagnostics.push(diag('warning', 'Enum.' + m[1] + ' is not in the bundled API snapshot. Verify the enum name.', lineOf(src, m.index)));
    } else if (!names.includes(m[2])) {
      const near = nearest(m[2], names);
      diagnostics.push(diag('error', 'Enum.' + m[1] + '.' + m[2] + ' does not exist.' + (near ? ' Did you mean Enum.' + m[1] + '.' + near + '?' : ''), lineOf(src, m.index)));
    }
  }
  // Validate property and method access on variables created with Instance.new.
  const vars = new Map();
  const instRe = /\b(?:local\s+)?([A-Za-z_]\w*)\s*=\s*Instance\.new\s*\(\s*["']([^"']+)["']/g;
  while ((m = instRe.exec(src))) vars.set(m[1], m[2]);
  vars.forEach((cls, name) => {
    const base = cls === 'MeshPart' ? 'MeshPart' : (ROBLOX_PROPS[cls] ? cls : null);
    const known = base ? new Set([...(ROBLOX_PROPS[base] || []), ...ROBLOX_COMMON_MEMBERS]) : null;
    if (!known) return;
    const accessRe = new RegExp('\\b' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*[.:]\\s*([A-Za-z_]\\w*)', 'g');
    let a;
    while ((a = accessRe.exec(src))) {
      const prop = a[1];
      if (known.has(prop)) continue;
      if (/^(?:new|typeof|constructor|prototype|toString|valueOf|eq|tostring)$/.test(prop)) continue;
      if (prop.startsWith('_')) continue;
      diagnostics.push(diag('warning', 'Property or method "' + prop + '" is not in the bundled API snapshot for ' + cls + '. It may not exist on this class; verify against the Roblox API reference.', lineOf(src, a.index)));
    }
  });
  const invented = [
    [/\bRunInLoop\s*\(/g, 'RunService has no RunInLoop method. Use RunService.Heartbeat:Connect(function(dt) ... end) or RunService.RenderStepped.'],
    [/\.CFrame\.Angles\s*\(/g, 'CFrame.Angles is a constructor on CFrame, not a method on a CFrame value. Use CFrame.Angles(...) and multiply it.']
  ];
  invented.forEach(([re, msg]) => {
    let d;
    while ((d = re.exec(src))) diagnostics.push(diag('error', msg, lineOf(src, d.index)));
  });
  const deprecated = [
    [/(?<![\w.])wait\s*\(/g, 'wait() is deprecated in Luau. Use task.wait().'],
    [/(?<![\w.])spawn\s*\(/g, 'spawn() is deprecated. Use task.spawn().'],
    [/(?<![\w.])delay\s*\(/g, 'delay() is deprecated. Use task.delay().'],
    [/:\s*remove\s*\(\s*\)/g, ':remove() is removed. Use :Destroy().'],
    [/\bHumanoid\s*:\s*LoadAnimation\s*\(/g, 'Humanoid:LoadAnimation is deprecated. Use humanoid:WaitForChild("Animator"):LoadAnimation(animation).'],
    [/\.FilteringEnabled\b/g, 'FilteringEnabled was removed. Use workspace.StreamingEnabled / server-authoritative logic instead.'],
    [/\bPlayer\.Mouse\b|\bplayer\.Mouse\b/g, 'Player.Mouse was removed. Use UserInputService for input.'],
    [/Instance\.new\s*\([^)]*,[^)]*\)/g, 'Instance.new with a parent argument is deprecated. Set .Parent explicitly after configuring the instance.']
  ];
  deprecated.forEach(([re, msg]) => {
    let d;
    while ((d = re.exec(src))) diagnostics.push(diag('warning', msg, lineOf(src, d.index)));
  });
  if (/\bLocalPlayer\b/.test(src) && !/LocalScript|localscript/i.test(src)) {
    diagnostics.push(diag('warning', 'Players.LocalPlayer only exists on the client. Put this in a LocalScript; server Scripts must use the player passed by an event.', lineOf(src, src.indexOf('LocalPlayer'))));
  }
  const errors = diagnostics.filter((d) => d.severity === 'error');
  const warnings = diagnostics.filter((d) => d.severity === 'warning');
  return { language: 'luau', ok: errors.length === 0, checkedBy: 'luau-structural+roblox-api', diagnostics, errors, warnings };
}

/* ---------------- JavaScript / TypeScript ---------------- */

function stripJs(src) {
  let out = '';
  let i = 0;
  const s = String(src);
  while (i < s.length) {
    const c = s[i];
    if (c === '/' && s[i + 1] === '/') {
      const end = s.indexOf('\n', i);
      const stop = end < 0 ? s.length : end;
      out += ' '.repeat(stop - i);
      i = stop;
      continue;
    }
    if (c === '/' && s[i + 1] === '*') {
      const end = s.indexOf('*/', i + 2);
      const stop = end < 0 ? s.length : end + 2;
      out += s.slice(i, stop).replace(/[^\n]/g, ' ');
      i = stop;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < s.length) {
        if (s[j] === '\\') { j += 2; continue; }
        if (s[j] === c) { j++; break; }
        j++;
      }
      out += s.slice(i, j).replace(/[^\n]/g, ' ');
      i = j;
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

const JS_GLOBALS = new Set(['console','window','globalThis','document','navigator','location','history','localStorage','sessionStorage','Math','JSON','Object','Array','String','Number','Boolean','Date','RegExp','Promise','Map','Set','WeakMap','WeakSet','Symbol','BigInt','Error','TypeError','ReferenceError','RangeError','SyntaxError','parseInt','parseFloat','isNaN','isFinite','Infinity','NaN','undefined','null','true','false','fetch','setTimeout','clearTimeout','setInterval','clearInterval','requestAnimationFrame','cancelAnimationFrame','alert','confirm','prompt','structuredClone','URL','URLSearchParams','FormData','Blob','File','FileReader','Image','Audio','Event','CustomEvent','AbortController','AbortSignal','TextEncoder','TextDecoder','crypto','performance','process','require','module','exports','global','Buffer','WebAssembly','Function','Proxy','Reflect','Intl','Atomics','SharedArrayBuffer','HTMLElement','Element','Node','DOMParser','CSSStyleSheet','getComputedStyle','matchMedia','addEventListener','removeEventListener','dispatchEvent']);

function jsDeclared(clean) {
  const names = new Set();
  let m;
  const re = /\b(?:let|const|var|function|class)\s+([A-Za-z_$][\w$]*)/g;
  while ((m = re.exec(clean))) names.add(m[1]);
  const fnRe = /\b(?:function\s*[A-Za-z_$][\w$]*\s*|\(([^()]*)\)\s*=>|[A-Za-z_$][\w$]*\s*=\s*\(([^()]*)\)\s*=>)/g;
  while ((m = fnRe.exec(clean))) {
    (m[1] || m[2] || '').split(',').forEach((p) => {
      const n = p.trim().split(/[=:]/)[0].trim();
      if (/^[A-Za-z_$][\w$]*$/.test(n)) names.add(n);
    });
  }
  const impRe = /\bimport\s+(?:([\s\S]*?)\s+from\s+)?["'][^"']+["']/g;
  while ((m = impRe.exec(clean))) {
    (m[1] || '').replace(/[{}*]/g, ' ').split(/[\s,]+/).forEach((p) => {
      const n = p.replace(/\bas\b/g, ' ').trim().split(/\s+/).pop();
      if (/^[A-Za-z_$][\w$]*$/.test(n)) names.add(n);
    });
  }
  const catchRe = /\bcatch\s*\(\s*([A-Za-z_$][\w$]*)/g;
  while ((m = catchRe.exec(clean))) names.add(m[1]);
  return names;
}

export function validateJs(code, opts) {
  const src = String(code || '');
  const language = (opts && opts.language) || 'javascript';
  const diagnostics = [];
  if (!src.trim()) return { language, ok: false, checkedBy: 'js-structural', diagnostics: [diag('error', 'No code was provided.', 1)] };
  const clean = stripJs(src);
  const stack = [];
  const re = /[{}()\[\]]/g;
  let m;
  while ((m = re.exec(clean))) {
    const tok = m[0];
    const line = lineOf(clean, m.index);
    if ('{(['.includes(tok)) stack.push({ tok, line });
    else {
      const want = tok === '}' ? '{' : tok === ')' ? '(' : '[';
      const last = stack.pop();
      if (!last || last.tok !== want) diagnostics.push(diag('error', 'Mismatched `' + tok + '`' + (last ? ' (opened with `' + last.tok + '` on line ' + last.line + ')' : ' with no opener') + '.', line));
    }
  }
  stack.forEach((b) => diagnostics.push(diag('error', '`' + b.tok + '` opened on line ' + b.line + ' is never closed.', b.line)));

  if (language === 'javascript') {
    // Catch undefined identifiers in console/alert/return contexts (e.g. totla instead of total).
    const declared = jsDeclared(clean);
    const reUse = /\b(?:console\.(?:log|warn|error|info)|alert|return)\s*\(([^)]*)\)/g;
    const seen = new Set();
    while ((m = reUse.exec(clean))) {
      const args = m[1];
      const idRe = /(^|[^.\w$])([A-Za-z_$][\w$]*)\b/g;
      let im;
      while ((im = idRe.exec(args))) {
        const name = im[2];
        if (seen.has(name)) continue;
        seen.add(name);
        if (JS_GLOBALS.has(name) || declared.has(name)) continue;
        if (/^(?:typeof|new|this|super)$/.test(name)) continue;
        const near = nearest(name, [...declared]);
        diagnostics.push(diag('error', '`' + name + '` is not declared in this snippet.' + (near ? ' Did you mean `' + near + '`?' : ' Declare it before use (or it will throw ReferenceError).'), lineOf(clean, m.index + im.index)));
      }
    }
  }
  if (language === 'typescript') {
    if (!/\b(?:interface|type|enum|namespace|declare)\b/.test(src) && /:\s*[A-Z][\w<>\[\]| ]*/.test(src)) {
      diagnostics.push(diag('warning', 'TypeScript annotations were detected. Run tsc for authoritative type checking; this browser check is structural only.', 1));
    }
  }
  const errors = diagnostics.filter((d) => d.severity === 'error');
  const warnings = diagnostics.filter((d) => d.severity === 'warning');
  return { language, ok: errors.length === 0, checkedBy: 'js-structural' + (language === 'javascript' ? '+undefined-identifiers' : ''), diagnostics, errors, warnings };
}

/* ---------------- Python ---------------- */

export function validatePython(code) {
  const src = String(code || '');
  const diagnostics = [];
  if (!src.trim()) return { language: 'python', ok: false, checkedBy: 'python-structural', diagnostics: [diag('error', 'No code was provided.', 1)] };
  const lines = src.split(/\r?\n/);
  let brackets = [];
  const stripLine = (line) => {
    let out = '';
    let quote = null;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (quote) {
        if (c === '\\') { i++; continue; }
        if (c === quote) quote = null;
        out += ' ';
        continue;
      }
      if (c === '#' ) break;
      if (c === '"' || c === "'") { quote = c; out += ' '; continue; }
      out += c;
    }
    return out;
  };
  lines.forEach((line, idx) => {
    const clean = stripLine(line);
    for (let i = 0; i < clean.length; i++) {
      const c = clean[i];
      if ('{(['.includes(c)) brackets.push({ c, line: idx + 1 });
      else if ('})]'.includes(c)) {
        const last = brackets.pop();
        const want = c === '}' ? '{' : c === ')' ? '(' : '[';
        if (!last || last.c !== want) diagnostics.push(diag('error', 'Mismatched `' + c + '`' + (last ? ' (opened on line ' + last.line + ')' : ' with no opener') + '.', idx + 1));
      }
    }
    if (/\t/.test(line) && /^ +\S/.test(line)) diagnostics.push(diag('warning', 'Mixed tabs and spaces in indentation can raise TabError.', idx + 1));
    if (/^\s*(?:def|class|if|elif|else|for|while|try|except|finally|with)\b[^#]*:\s*$/.test(line)) {
      const next = lines.slice(idx + 1).find((l) => l.trim() && !l.trim().startsWith('#'));
      if (next != null && !/^\s+/.test(next)) diagnostics.push(diag('error', 'Block on line ' + (idx + 1) + ' ends with ":" but the next statement is not indented.', idx + 1));
    }
    if (/^\s*def\s+[A-Za-z_]\w*\s*\([^)]*$/.test(line)) diagnostics.push(diag('error', 'Function signature on line ' + (idx + 1) + ' looks incomplete (missing `)`).', idx + 1));
  });
  brackets.forEach((b) => diagnostics.push(diag('error', '`' + b.c + '` opened on line ' + b.line + ' is never closed.', b.line)));
  const errors = diagnostics.filter((d) => d.severity === 'error');
  const warnings = diagnostics.filter((d) => d.severity === 'warning');
  return { language: 'python', ok: errors.length === 0, checkedBy: 'python-structural', diagnostics, errors, warnings };
}

/* ---------------- JSON / HTML / CSS ---------------- */

export function validateJson(code) {
  const src = String(code || '').trim();
  const diagnostics = [];
  try {
    const value = JSON.parse(src);
    return { language: 'json', ok: true, checkedBy: 'JSON.parse', diagnostics, errors: [], warnings: [], value };
  } catch (e) {
    const m = String(e.message || e).match(/position\s+(\d+)/i);
    const pos = m ? Number(m[1]) : 0;
    diagnostics.push(diag('error', 'Invalid JSON: ' + (e.message || e), lineOf(src, pos)));
    return { language: 'json', ok: false, checkedBy: 'JSON.parse', diagnostics, errors: diagnostics, warnings: [] };
  }
}

export function validateHtml(code) {
  const src = String(code || '');
  const diagnostics = [];
  if (!src.trim()) return { language: 'html', ok: false, checkedBy: 'DOMParser', diagnostics: [diag('error', 'No code was provided.', 1)] };
  if (typeof DOMParser === 'undefined') {
    return { language: 'html', ok: true, checkedBy: 'unavailable', diagnostics: [diag('warning', 'DOMParser is unavailable here; HTML was not validated.', 1)], errors: [], warnings: [] };
  }
  try {
    const doc = new DOMParser().parseFromString(src, 'text/html');
    const err = doc.querySelector('parsererror');
    if (err) diagnostics.push(diag('error', 'HTML parser error: ' + err.textContent.slice(0, 200), 1));
    const bodyText = doc.body ? doc.body.textContent : '';
    if (/^\s*<!doctype/i.test(src) && !doc.querySelector('html')) diagnostics.push(diag('error', 'The document declares a doctype but has no html element.', 1));
    if (!src.trim() && !bodyText) diagnostics.push(diag('warning', 'The HTML body is empty.', 1));
  } catch (e) {
    diagnostics.push(diag('error', 'HTML parser failed: ' + (e.message || e), 1));
  }
  const errors = diagnostics.filter((d) => d.severity === 'error');
  return { language: 'html', ok: errors.length === 0, checkedBy: 'DOMParser', diagnostics, errors, warnings: diagnostics.filter((d) => d.severity === 'warning') };
}

export function validateCss(code) {
  const src = String(code || '');
  const diagnostics = [];
  const stack = [];
  for (let i = 0; i < src.length; i++) {
    if (src[i] === '{') stack.push(lineOf(src, i));
    else if (src[i] === '}') {
      if (!stack.length) diagnostics.push(diag('error', 'Unexpected `}` with no opening `{`.', lineOf(src, i)));
      else stack.pop();
    }
  }
  stack.forEach((line) => diagnostics.push(diag('error', '`{` opened on line ' + line + ' is never closed.', line)));
  if (typeof CSSStyleSheet !== 'undefined' && src.trim()) {
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(src);
      if (!sheet.cssRules.length && /[{};]/.test(src)) diagnostics.push(diag('warning', 'The CSS parser accepted no rules; check for malformed declarations.', 1));
    } catch (e) {
      diagnostics.push(diag('error', 'CSS parse error: ' + (e.message || e), 1));
    }
  }
  const errors = diagnostics.filter((d) => d.severity === 'error');
  return { language: 'css', ok: errors.length === 0, checkedBy: 'CSSStyleSheet', diagnostics, errors, warnings: diagnostics.filter((d) => d.severity === 'warning') };
}

/* ---------------- dispatch ---------------- */

export function validateCode(language, code) {
  const lang = normalizeLanguage(language);
  if (lang === 'luau' || lang === 'lua') return validateLuau(code, { language: lang });
  if (lang === 'javascript' || lang === 'typescript') return validateJs(code, { language: lang });
  if (lang === 'python') return validatePython(code);
  if (lang === 'json' || lang === 'omni-project' || lang === 'project') return validateJson(code);
  if (lang === 'html') return validateHtml(code);
  if (lang === 'css') return validateCss(code);
  return { language: lang, ok: true, checkedBy: 'none', diagnostics: [], errors: [], warnings: [], unvalidated: true };
}

export function validateReply(text) {
  const blocks = extractCodeBlocks(text);
  const results = blocks.map((b) => ({ block: b, result: validateCode(b.lang, b.code) }));
  const errors = results.flatMap((r) => r.result.errors.map((e) => ({ ...e, language: r.result.language })));
  const warnings = results.flatMap((r) => r.result.warnings.map((w) => ({ ...w, language: r.result.language })));
  return { blocks, results, errors, warnings, ok: errors.length === 0, checkedBy: [...new Set(results.map((r) => r.result.checkedBy))] };
}

export function diagnosticSummary(report) {
  if (!report || !report.blocks.length) return '';
  if (!report.errors.length && !report.warnings.length) {
    return 'Checked ' + report.blocks.length + ' code block' + (report.blocks.length === 1 ? '' : 's') + ' with ' + report.checkedBy.join(', ') + '. No syntax issues found.';
  }
  const parts = [];
  if (report.errors.length) parts.push(report.errors.length + ' error' + (report.errors.length === 1 ? '' : 's'));
  if (report.warnings.length) parts.push(report.warnings.length + ' warning' + (report.warnings.length === 1 ? '' : 's'));
  return parts.join(', ') + ' found in ' + report.blocks.length + ' code block' + (report.blocks.length === 1 ? '' : 's') + '.';
}

export function diagnosticsForModel(report) {
  const lines = [];
  report.results.forEach(({ block, result }) => {
    if (!result.diagnostics.length) return;
    lines.push('[' + block.lang + '] ' + result.checkedBy);
    result.diagnostics.slice(0, 12).forEach((d) => {
      lines.push('- ' + d.severity.toUpperCase() + (d.line ? ' line ' + d.line : '') + ': ' + d.message);
    });
  });
  return lines.join('\n');
}

export function buildRepairPrompt(userPrompt, reply, report) {
  return [
    'You are repairing code you just wrote. The validator found real issues.',
    'Original user request:',
    userPrompt,
    '',
    'Your previous reply:',
    reply,
    '',
    'Validator diagnostics:',
    diagnosticsForModel(report),
    '',
    'Return the full corrected answer with complete fenced code blocks. If the answer used an omni-project block, keep that format and make it strictly valid JSON (no comments, no triple quotes, escaped strings). Fix every error. Keep the requested behavior and do not add unrelated features. If a warning is about an API you cannot verify, replace it with a documented API or explain the uncertainty. Do not claim the code was run.'
  ].join('\n');
}

/* ---------------- instruction contracts ---------------- */

export function parseConstraints(prompt) {
  const p = String(prompt || '');
  const c = {};
  let m = p.match(/\bexactly\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+sentences?\b/i);
  if (m) c.sentences = wordNum(m[1]);
  m = p.match(/\bexactly\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+words?\b/i);
  if (m) c.words = wordNum(m[1]);
  m = p.match(/\bexactly\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:bullet points?|bullets?|items?|lines?)\b/i);
  if (m) c.bullets = wordNum(m[1]);
  m = p.match(/\b(?:under|fewer than|less than|no more than|maximum(?: of)?)\s+(\d+)\s+words?\b/i);
  if (m) c.maxWords = Number(m[1]);
  const forbidden = [];
  const fre = /\b(?:do not|don't|never|without)\s+(?:use|say|include|mention|write)\s+(?:the\s+)?(?:word|phrase)\s+["'“]?([^"'”.\n]+?)["'”]?(?=[.,;\n]|$)/gi;
  while ((m = fre.exec(p))) forbidden.push(m[1].trim());
  if (forbidden.length) c.forbidden = forbidden;
  if (/\b(?:return|reply|respond|output|answer)\s+(?:with\s+)?only\s+(?:valid\s+)?json\b/i.test(p) || /\bjson[- ]only\b/i.test(p)) c.jsonOnly = true;
  return c;
}

function wordNum(v) {
  const map = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  return map[String(v).toLowerCase()] || Number(v) || 0;
}

export function sentenceCount(text) {
  const clean = String(text || '').replace(/```[\s\S]*?```/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return 0;
  const parts = clean.match(/[^.!?]+[.!?]+(?=\s|$)|[^.!?]+$/g) || [];
  return parts.map((x) => x.trim()).filter((x) => /[A-Za-z0-9]/.test(x)).length;
}

export function checkConstraints(text, constraints) {
  const violations = [];
  if (!constraints) return violations;
  const clean = String(text || '').replace(/```[\s\S]*?```/g, ' ').trim();
  if (constraints.sentences) {
    const n = sentenceCount(clean);
    if (n !== constraints.sentences) violations.push('Expected exactly ' + constraints.sentences + ' sentence' + (constraints.sentences === 1 ? '' : 's') + ', found ' + n + '.');
  }
  const words = clean.split(/\s+/).filter(Boolean);
  if (constraints.maxWords && words.length > constraints.maxWords) violations.push('Expected at most ' + constraints.maxWords + ' words, found ' + words.length + '.');
  if (constraints.words && !constraints.bullets) {
    if (words.length !== constraints.words) violations.push('Expected exactly ' + constraints.words + ' words, found ' + words.length + '.');
  }
  if (constraints.bullets) {
    const lines = String(text || '').split(/\n/).map((l) => l.trim()).filter((l) => /^[-*•]\s+/.test(l));
    if (lines.length !== constraints.bullets) violations.push('Expected exactly ' + constraints.bullets + ' bullet points, found ' + lines.length + '.');
    if (constraints.words && lines.length) {
      const bad = lines.filter((l) => l.replace(/^[-*•]\s+/, '').trim().split(/\s+/).filter(Boolean).length !== constraints.words);
      if (bad.length) violations.push('Each bullet must contain exactly ' + constraints.words + ' words; ' + bad.length + ' did not.');
    }
  }
  (constraints.forbidden || []).forEach((word) => {
    const re = new RegExp('\\b' + String(word).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i');
    if (re.test(clean)) violations.push('Forbidden word or phrase used: “' + word + '”.');
  });
  if (constraints.jsonOnly) {
    const raw = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
    try { JSON.parse(raw); } catch (e) { violations.push('Response is not strict JSON.'); }
  }
  return violations;
}

export function buildConstraintRepairPrompt(userPrompt, reply, violations) {
  return [
    'Your previous answer violated explicit formatting instructions.',
    'Original request:',
    userPrompt,
    '',
    'Previous answer:',
    reply,
    '',
    'Violations:',
    ...violations.map((v) => '- ' + v),
    '',
    'Rewrite the answer so it satisfies every constraint exactly. Output only the corrected answer.'
  ].join('\n');
}

/* ---------------- 30-case evaluation fixtures ---------------- */

const rb = (code) => ({ language: 'luau', code });
const js = (code) => ({ language: 'javascript', code });
const py = (code) => ({ language: 'python', code });

export const CODING_EVAL_TESTS = [
  { id: 'rb-gui', name: 'Roblox GUI creation', language: 'luau', prompt: 'Create a Roblox ScreenGui with a title label and a button.', fixture: 'local gui = Instance.new("ScreenGui")\nlocal frame = Instance.new("Frame")\nframe.Parent = gui\ngui.Parent = game.Players.LocalPlayer:WaitForChild("PlayerGui")', expectErrors: 0 },
  { id: 'rb-playergui', name: 'ScreenGui in PlayerGui', language: 'luau', prompt: 'Show a ScreenGui in PlayerGui from a LocalScript.', fixture: 'local player = game.Players.LocalPlayer\nlocal gui = Instance.new("ScreenGui")\ngui.Parent = player:WaitForChild("PlayerGui")', expectErrors: 0 },
  { id: 'rb-remote-event', name: 'RemoteEvent client/server', language: 'luau', prompt: 'Use a RemoteEvent to send a message from client to server.', fixture: 'local remote = game:GetService("ReplicatedStorage"):WaitForChild("Ping")\nremote:FireServer("hello")\nremote.OnServerEvent:Connect(function(player, msg) print(player.Name, msg) end)', expectErrors: 0 },
  { id: 'rb-remote-function', name: 'RemoteFunction invoke', language: 'luau', prompt: 'Use a RemoteFunction to ask the server for data.', fixture: 'local rf = game:GetService("ReplicatedStorage"):WaitForChild("GetData")\nlocal data = rf:InvokeServer()\nrf.OnServerInvoke = function(player) return {coins = 10} end', expectErrors: 0 },
  { id: 'rb-module', name: 'ModuleScript pattern', language: 'luau', prompt: 'Write a ModuleScript with a function.', fixture: 'local M = {}\nfunction M.add(a, b)\n  return a + b\nend\nreturn M', expectErrors: 0 },
  { id: 'rb-vehicle', name: 'Vehicle seat drive script', language: 'luau', prompt: 'Drive a VehicleSeat forward while occupied.', fixture: 'local seat = script.Parent\nlocal body = seat.AssemblyLinearVelocity\nseat:GetPropertyChangedSignal("Occupant"):Connect(function()\n  if seat.Occupant then\n    seat.AssemblyLinearVelocity = Vector3.new(0, 0, -20)\n  end\nend)', expectErrors: 0 },
  { id: 'rb-character', name: 'Character humanoid access', language: 'luau', prompt: 'Get the Humanoid and set WalkSpeed.', fixture: 'local player = game.Players.LocalPlayer\nlocal char = player.Character or player.CharacterAdded:Wait()\nlocal humanoid = char:WaitForChild("Humanoid")\nhumanoid.WalkSpeed = 20', expectErrors: 0 },
  { id: 'rb-tool', name: 'Tool activated handler', language: 'luau', prompt: 'Handle a Tool being activated.', fixture: 'local tool = script.Parent\ntool.Activated:Connect(function()\n  print("used")\nend)', expectErrors: 0 },
  { id: 'rb-datastore', name: 'DataStore with pcall', language: 'luau', prompt: 'Save player coins in a DataStore safely.', fixture: 'local ds = game:GetService("DataStoreService"):GetDataStore("Coins")\nlocal function save(player, coins)\n  local ok, err = pcall(function()\n    ds:SetAsync("u_" .. player.UserId, coins)\n  end)\n  if not ok then warn(err) end\nend', expectErrors: 0 },
  { id: 'rb-physics', name: 'Physics constraint', language: 'luau', prompt: 'Attach two parts with a HingeConstraint.', fixture: 'local hinge = Instance.new("HingeConstraint")\nhinge.Attachment0 = script.Parent.Attachment0\nhinge.Attachment1 = script.Parent.Attachment1\nhinge.Parent = script.Parent', expectErrors: 0 },
  { id: 'rb-invalid-api', name: 'Invalid Roblox API detection', language: 'luau', prompt: 'This code uses a property that does not exist; identify it.', fixture: 'local part = Instance.new("Part")\npart.GravityScale = 2\nprint(part.Position)', expectDiagnostic: /GravityScale|not in the bundled|does not exist/i },
  { id: 'rb-syntax', name: 'Luau syntax error', language: 'luau', prompt: 'Find the missing end.', fixture: 'local function greet(name)\n  print("hi", name)\n\nprint("done")', expectErrors: 1 },
  { id: 'lua-tables', name: 'Lua tables and functions', language: 'luau', prompt: 'Return a table of players sorted by score.', fixture: 'local players = {{name="A", score=3}, {name="B", score=9}}\ntable.sort(players, function(a, b) return a.score > b.score end)\nreturn players', expectErrors: 0 },
  { id: 'js-functions', name: 'JavaScript function', language: 'javascript', prompt: 'Write a function that sums an array.', fixture: 'function sum(nums) {\n  return nums.reduce((a, b) => a + b, 0);\n}\nconsole.log(sum([1, 2, 3]));', expectErrors: 0 },
  { id: 'ts-typing', name: 'TypeScript typing', language: 'typescript', prompt: 'Write a typed function that returns a user name.', fixture: 'interface User { name: string; age: number }\nfunction nameOf(user: User): string {\n  return user.name;\n}', expectErrors: 0 },
  { id: 'py-functions', name: 'Python function', language: 'python', prompt: 'Write a function that squares a number.', fixture: 'def square(n):\n    return n * n\n\nprint(square(4))', expectErrors: 0 },
  { id: 'py-debug', name: 'Python indentation bug', language: 'python', prompt: 'Find the indentation error.', fixture: 'def greet(name):\nprint("hi", name)', expectErrors: 1 },
  { id: 'html-component', name: 'HTML component', language: 'html', prompt: 'Create a card component.', fixture: '<!doctype html>\n<html><body><div class="card"><h2>Title</h2><p>Text</p></div></body></html>', expectErrors: 0 },
  { id: 'css-styling', name: 'CSS styling', language: 'css', prompt: 'Style a card with rounded corners.', fixture: '.card { border-radius: 12px; padding: 16px; background: #111; }', expectErrors: 0 },
  { id: 'json-valid', name: 'JSON validation', language: 'json', prompt: 'Return valid JSON for a task.', fixture: '{"name":"Task","done":false,"tags":["a","b"]}', expectErrors: 0 },
  { id: 'json-invalid', name: 'Invalid JSON detection', language: 'json', prompt: 'Find the JSON syntax error.', fixture: '{"name":"Task", "done": false,}', expectErrors: 1 },
  { id: 'multi-file', name: 'Multi-file project structure', language: 'html', prompt: 'Create an HTML file that loads a CSS file and a JS file.', fixture: '<!doctype html>\n<html><head><link rel="stylesheet" href="styles.css"></head><body><script src="script.js"></script></body></html>', expectErrors: 0 },
  { id: 'debug-js-typo', name: 'Debug undefined variable typo', language: 'javascript', prompt: 'Find and fix the bug in this loop.', fixture: 'let total = 0;\nfor (let i = 1; i <= 5; i++) {\n  total += i;\n}\nconsole.log(totla);', expectDiagnostic: /totla|Did you mean `total`/i },
  { id: 'js-missing-var', name: 'Missing variable declaration', language: 'javascript', prompt: 'Find the undefined variable.', fixture: 'function greet() {\n  console.log(message);\n}', expectDiagnostic: /message|not declared/i },
  { id: 'js-malformed', name: 'Malformed function braces', language: 'javascript', prompt: 'Find the missing brace.', fixture: 'function broken() {\n  if (true) {\n    console.log("x");\n}', expectErrors: 1 },
  { id: 'rb-nonexistent-class', name: 'Nonexistent Roblox class', language: 'luau', prompt: 'Check this class name.', fixture: 'local x = Instance.new("SuperPart")', expectDiagnostic: /SuperPart|not in the bundled/i },
  { id: 'rb-invalid-enum', name: 'Invalid Roblox enum', language: 'luau', prompt: 'Check this enum value.', fixture: 'local key = Enum.KeyCode.TehA', expectDiagnostic: /TehA|does not exist/i },
  { id: 'rb-invalid-service', name: 'Invalid Roblox service', language: 'luau', prompt: 'Check this service name.', fixture: 'local s = game:GetService("PlayerService")', expectDiagnostic: /PlayerService|Did you mean "Players"/i },
  { id: 'rb-understanding', name: 'Understand existing code', language: 'luau', prompt: 'Explain what this script does.', fixture: 'local Players = game:GetService("Players")\nPlayers.PlayerAdded:Connect(function(player)\n  print(player.Name .. " joined")\nend)', expectErrors: 0 },
  { id: 'rb-modify-safe', name: 'Modify code without breaking it', language: 'luau', prompt: 'Add a coin counter to this GUI script.', fixture: 'local gui = Instance.new("ScreenGui")\nlocal label = Instance.new("TextLabel")\nlabel.Text = "Coins: 0"\nlabel.Parent = gui\ngui.Parent = game.Players.LocalPlayer:WaitForChild("PlayerGui")', expectErrors: 0 },
  { id: 'rb-json-in-lua', name: 'Reject JSON inside a Lua block', language: 'luau', prompt: 'This project block was placed in a lua fence; identify the format error.', fixture: '-- omni-project\n{\n  "name": "Spin Part",\n  "files": {\n    "main.lua": """\n    print("hi")\n    """\n  }\n}', expectDiagnostic: /valid JSON|triple-quoted|omni-project/i },
  { id: 'rb-invented-runinloop', name: 'Reject invented RunInLoop API', language: 'luau', prompt: 'Check this loop against the Roblox API.', fixture: 'local rs = game:GetService("RunService")\nrs.RunInLoop(function()\n  print("tick")\nend)', expectDiagnostic: /RunInLoop|Heartbeat|does not exist/i },
  { id: 'rb-cframe-angles', name: 'Reject CFrame.Angles misuse', language: 'luau', prompt: 'Check this CFrame rotation.', fixture: 'local part = Instance.new("Part")\npart.CFrame = part.CFrame.Angles(0, math.pi, 0)', expectDiagnostic: /CFrame\.Angles|constructor/i },
  { id: 'project-json-valid', name: 'Accept valid omni-project JSON', language: 'omni-project', prompt: 'Validate a workspace project payload.', fixture: '{"name":"Spin Part","files":[{"path":"main.lua","content":"local p = Instance.new(\\\"Part\\\")\\np.Parent = workspace"}]}', expectErrors: 0 }
];

export function runFixtureSuite(tests) {
  const list = Array.isArray(tests) ? tests : CODING_EVAL_TESTS;
  return list.map((t) => {
    const result = validateCode(t.language, t.fixture);
    let pass;
    let reason;
    if (t.expectErrors != null) {
      pass = result.errors.length === t.expectErrors;
      reason = pass ? 'Expected ' + t.expectErrors + ' error(s); validator found ' + result.errors.length + '.' : 'Expected ' + t.expectErrors + ' error(s) but found ' + result.errors.length + ': ' + result.errors.map((e) => e.message).join(' | ');
    } else if (t.expectDiagnostic) {
      const all = result.diagnostics.map((d) => d.message).join(' | ');
      pass = t.expectDiagnostic.test(all);
      reason = pass ? 'Expected diagnostic matched: ' + all.slice(0, 180) : 'Expected diagnostic /' + t.expectDiagnostic.source + '/ was not found. Got: ' + (all || 'no diagnostics');
    } else {
      pass = result.ok;
      reason = result.ok ? 'No errors.' : result.errors.map((e) => e.message).join(' | ');
    }
    return { id: t.id, name: t.name, pass, reason, checkedBy: result.checkedBy, errors: result.errors.length, warnings: result.warnings.length };
  });
}
