import { Color, ColorScheme, Size, VirtualNode, KeyboardType, Edge, Point, KeywordPoint, Visibility, ReadableStream, FunctionComponent, AppIntent, AppIntentProtocol, Cookie, MapCoordinate, MapRegion, MapPointsOfInterestSpec, MapStyleSpec } from "scripting"

declare global {

  /** An owned native audio/video sample. Dispose each sample after enqueue settles. */
  interface MediaSample {
    readonly mediaType: 'audio' | 'video'
    readonly presentationTime: MediaTime
    readonly decodeTime: MediaTime
    readonly duration: MediaTime
    readonly sampleCount: number
    /** A drain/empty-edit marker with no media payload; timing may be nonnumeric. Preserve its position in the stream. */
    readonly isMarker: boolean
    readonly disposed: boolean
    dispose(): void
  }
  /** Serialized raw sample reader. Main App, iOS 17+. */
  class MediaSampleReader {
    private constructor()
    /** decoded defaults to true; false preserves original compressed packets. */
    static create(asset: AVAsset, mediaType: 'audio' | 'video', options?: { decoded?: boolean; trackIndex?: number }): Promise<MediaSampleReader>
    /** null only at successful end of stream. Only one read may be pending. */
    copyNextSampleBuffer(): Promise<MediaSample | null>
    dispose(): void
  }
  interface SampleBufferRenderer {
    readonly id: string
    readonly mediaType: 'audio' | 'video'
    readonly status: 'unknown' | 'rendering' | 'failed' | 'disposed'
    readonly error: string | null
    /** Resolves when accepted by the native queue, not when presented. Maximum 8 pending samples, 64 MiB; 30-second timeout. */
    enqueue(sample: MediaSample): Promise<void>
    /** Cancels pending submissions and clears native queued data. */
    flush(): Promise<void>
    dispose(): void
  }
  /** Video rendering on a synchronizer clock; mount with SampleBufferView. */
  class AVSampleBufferDisplayLayer implements SampleBufferRenderer {
    constructor()
    readonly id: string
    readonly mediaType: 'video'
    readonly status: SampleBufferRenderer['status']
    readonly error: string | null
    readonly requiresFlushToResumeDecoding: boolean
    enqueue(sample: MediaSample): Promise<void>
    flush(): Promise<void>
    dispose(): void
  }
  /** Audio rendering on a synchronizer clock; uses the shared audio session. */
  class AVSampleBufferAudioRenderer implements SampleBufferRenderer {
    constructor()
    readonly id: string
    readonly mediaType: 'audio'
    readonly status: SampleBufferRenderer['status']
    readonly error: string | null
    volume: number
    muted: boolean
    enqueue(sample: MediaSample): Promise<void>
    flush(): Promise<void>
    dispose(): void
  }
  /** One shared audio/video timeline. Attach renderers before enqueueing. */
  class AVSampleBufferRenderSynchronizer {
    constructor()
    readonly rate: number
    readonly currentTime: MediaTime
    /** rate 0 pauses; finite positive rates play. Invalid media time preserves the current timeline. Optional hostTime anchors both numeric times. */
    setRate(rate: number, time: MediaTime, hostTime?: MediaTime): void
    addRenderer(renderer: AVSampleBufferDisplayLayer | AVSampleBufferAudioRenderer): void
    /** Flushes before detaching. Detached renderers may be attached again. */
    removeRenderer(renderer: AVSampleBufferDisplayLayer | AVSampleBufferAudioRenderer): Promise<void>
    /** Stops the clock and disposes its attached renderers. */
    dispose(): void
  }

  /** Audio graphs and native audio processing in main App scripts (iOS/iPadOS 17+). Individual options report system availability. */
  namespace AVAudio {
    type SampleType = 'float32' | 'float64' | 'int16' | 'int32'
    type Samples = Float32Array | Float64Array | Int16Array | Int32Array
    type SettingValue = string | number | boolean | Uint8Array | readonly SettingValue[] | { readonly [key: string]: SettingValue }
    type Settings = Readonly<Record<string, SettingValue>>
    type ErrorCode = 'invalidArgument' | 'permissionDenied' | 'ERR_PRO_REQUIRED' | 'notSupported' |
      'wrongOwner' | 'disposed' | 'invalidated' | 'resourceBusy' | 'cancelled' | 'startFailed' |
      'nativeError' | 'cleanupFailed' | 'queueOverflow' | 'formatMismatch' | 'needsRebuild'
    interface Error extends globalThis.Error { code: ErrorCode; operation: string; nativeDomain?: string; nativeCode?: number; partialFilePath?: string }
    interface Point3D { x: number; y: number; z: number }
    interface VectorOrientation { forward: Point3D; up: Point3D }
    interface AngularOrientation { yaw: number; pitch: number; roll: number }
    interface ComponentDescription { type: number; subtype: number; manufacturer: number; flags?: number; flagsMask?: number }
    interface Component extends ComponentDescription { name: string; manufacturerName: string; version: number; available: boolean; hasCustomView: boolean | null }
    interface Parameter {
      address: string; identifier: string; name: string; keyPath: string; minimum: number; maximum: number;
      unit: number; unitName: string | null; flags: number; valueStrings: readonly string[] | null;
      dependentParameters: readonly string[]
    }
    interface ParameterGroup { identifier: string; name: string; keyPath: string; children: readonly (ParameterGroup | Parameter)[] }
    interface ParameterChange { address: string; value: number; hostTime: string; eventType: 'value' | 'touch' | 'release'; discontinuity: boolean }
    interface ParameterEvent { address: string; value: number; sampleTime: number; rampDuration?: number }
    interface EventStatistics { acceptedEvents: number; deliveredEvents: number; queuedEvents: number; droppedEvents: number; allocatedBytes: number; closed: boolean; failure: Error | null }
  interface ParameterObserver { next(): Promise<readonly ParameterChange[] | null>; close(): Promise<void>; getStatistics(): Promise<EventStatistics> }
    interface Preset { number: number; name: string }
    interface Mixing {
      volume?: number; pan?: number; position?: Point3D; renderingAlgorithm?: number; sourceMode?: number;
      pointSourceInHeadMode?: number; obstruction?: number; occlusion?: number; reverbBlend?: number; rate?: number
    }
    interface MixingState extends Partial<Mixing> { supported: readonly (keyof Mixing)[] }
    interface ConnectionPoint { node: AVAudioNode; bus: number }
    interface StreamStatistics {
      acceptedFrames: number; consumedFrames: number; queuedFrames: number; droppedFrames: number;
      underflowFrames: number; insufficientRequests?: number; allocatedBytes: number; generation: number; ended: boolean; closed: boolean; failure: Error | null
    }
    interface ObservationOptions { maximumFrameCount?: number; slotCount?: number; overflow?: 'dropOldest' | 'latest' | 'error' }
    interface ObservedPCM { buffer: AVAudioPCMBuffer; time: AVAudioTime | null; sequence: string; discontinuity: boolean; renderEpoch: number }
    interface Observation { read(): Promise<ObservedPCM | null>; close(): Promise<void>; getStatistics(): Promise<StreamStatistics> }
    interface PCMQueueOptions { format: AVAudioFormat; queueFrames?: number; maximumFrameCount?: number }
    interface PCMQueue {
      /** Returns accepted frames. Partial acceptance and a full queue are explicit. */
      enqueue(buffer: AVAudioPCMBuffer): Promise<number>
      end(): Promise<void>
      drain(): Promise<void>
      close(): Promise<void>
      getStatistics(): Promise<StreamStatistics>
    }
    interface RenderResult { status: 'success' | 'insufficientDataFromInputNode' | 'cannotDoInCurrentContext' | 'error'; buffer: AVAudioPCMBuffer; sampleTime: number; renderEpoch: number }
    interface ExportOptions {
      filePath: string; settings: Settings; frameCount: number; tailFrames?: number; chunkFrames?: number;
      overwrite?: boolean; partialFile?: 'remove' | 'keep'
    }
    interface ExportProgress { renderedFrames: number; totalFrames: number; writtenFrames: number }
    interface ExportResult { filePath: string; frameCount: number; fileFormat: AVAudioFormat }
    interface ExportTask { readonly finished: Promise<ExportResult>; getProgress(): Promise<ExportProgress>; cancel(): Promise<void> }
    type PlaybackOutcome = { status: 'completed'; callbackType: AVAudioPlayerNode.CompletionType } |
      { status: 'cancelled'; reason: 'stopped' | 'engineStopped' | 'reset' | 'replaced' | 'configurationChanged' | 'disposed' }
    interface PlaybackTicket { readonly id: string; readonly finished: Promise<PlaybackOutcome>; getState(): Promise<'pending' | PlaybackOutcome> }
    type SequencerEvent =
      { type: 'note'; channel: number; note: number; velocity: number; duration: number } |
      { type: 'controlChange'; channel: number; controller: number; value: number } |
      { type: 'polyPressure'; channel: number; note: number; pressure: number } |
      { type: 'programChange'; channel: number; program: number } |
      { type: 'channelPressure'; channel: number; pressure: number } |
      { type: 'pitchBend'; channel: number; value: number } |
      { type: 'extendedNote'; note: number; velocity: number; instrumentID: number; groupID: number; duration: number } |
      { type: 'sysex'; data: Uint8Array } |
      { type: 'extendedTempo'; bpm: number } |
      { type: 'meta'; metaType: number; data: Uint8Array } |
      { type: 'parameter'; parameterID: number; scope: number; element: number; value: number } |
      { type: 'preset'; scope: number; element: number; propertyListData: Uint8Array } |
      { type: 'user'; data: Uint8Array }
    interface TimedEvent { beat: number; event: SequencerEvent }
  /** Native enumeration exposes metadata for opaque payload events. Full user data is delivered by observeUserEvents. */
  type SequencerEventInfo = Exclude<SequencerEvent, { type: 'sysex' | 'meta' | 'user' }> |
    { type: 'sysex'; sizeInBytes: number } | { type: 'meta'; metaType: number } | { type: 'user'; sizeInBytes: number }
  interface EnumeratedEvent { beat: number; event: SequencerEventInfo }
    interface TrackState {
      lengthInBeats: number; lengthInSeconds: number; offsetTime: number; timeResolution: number;
      muted: boolean; soloed: boolean; loopEnabled: boolean; loopStart: number; loopDuration: number; numberOfLoops: number;
      destination: AVAudioUnit | null; usesAutomatedParameters: boolean
    }
  }

  class AVAudioChannelLayout {
    constructor(options: { tag: number } | { bitmap: number } | { descriptions: readonly { label: number; flags: number; coordinates: readonly [number, number, number] }[] })
    readonly channelCount: number
    /** A copied native AudioChannelLayout, including variable-length channel descriptions. */
    copyData(): Uint8Array
  }

  class AVAudioFormat {
    constructor(options: { sampleRate: number; channelCount?: number; channelLayout?: AVAudioChannelLayout; sampleType?: AVAudio.SampleType; interleaved?: boolean } | { settings: AVAudio.Settings })
    readonly sampleRate: number
    readonly channelCount: number
    readonly sampleType: AVAudio.SampleType | null
    readonly interleaved: boolean
    readonly isStandard: boolean
    readonly channelLayout: AVAudioChannelLayout | null
    readonly settings: AVAudio.Settings
    equals(other: AVAudioFormat): boolean
    copyStreamDescription(): Uint8Array
  }

  class AVAudioTime {
    constructor(options: { hostTime: string; sampleTime?: number; sampleRate?: number } | { sampleTime: number; sampleRate: number; hostTime?: string })
    readonly hostTime: string | null
    readonly sampleTime: number | null
    readonly sampleRate: number
    static hostTimeForSeconds(seconds: number): string
    static secondsForHostTime(hostTime: string): number
    extrapolate(anchor: AVAudioTime): AVAudioTime | null
  }

  class AVAudioPCMBuffer {
    private constructor()
    static allocate(format: AVAudioFormat, frameCapacity: number): Promise<AVAudioPCMBuffer>
    /** Planar: one typed array per channel. Interleaved: one array of frame-major samples. */
    static fromChannels(channels: readonly AVAudio.Samples[], format: AVAudioFormat): Promise<AVAudioPCMBuffer>
    static fromInterleaved(samples: AVAudio.Samples, format: AVAudioFormat): Promise<AVAudioPCMBuffer>
    readonly format: AVAudioFormat
    readonly frameCapacity: number
    readonly frameLength: number
    setFrameLength(frames: number): Promise<void>
    copyChannels(): Promise<readonly AVAudio.Samples[]>
    copyInterleaved(): Promise<AVAudio.Samples>
    copy(): Promise<AVAudioPCMBuffer>
    dispose(): Promise<void>
  }

  class AVAudioCompressedBuffer {
    private constructor()
    static create(options: { format: AVAudioFormat; packetCapacity: number; maximumPacketSize: number; data?: Uint8Array; packetDescriptions?: readonly { startOffset: number; variableFramesInPacket: number; dataByteSize: number }[]; packetCount?: number }): Promise<AVAudioCompressedBuffer>
    readonly format: AVAudioFormat
    readonly packetCapacity: number
    readonly packetCount: number
    readonly byteCapacity: number
    readonly byteLength: number
    readonly maximumPacketSize: number
    copyData(): Promise<Uint8Array>
    getPacketDescriptions(): Promise<readonly { startOffset: number; variableFramesInPacket: number; dataByteSize: number }[]>
    dispose(): Promise<void>
  }

  class AVAudioFile {
    private constructor()
    static openForReading(path: string, options?: { sampleType?: AVAudio.SampleType; interleaved?: boolean }): Promise<AVAudioFile>
    static openForWriting(path: string, settings: AVAudio.Settings, options?: { sampleType?: AVAudio.SampleType; interleaved?: boolean; overwrite?: boolean }): Promise<AVAudioFile>
    readonly processingFormat: AVAudioFormat
    readonly fileFormat: AVAudioFormat
    getState(): Promise<{ length: number; framePosition: number; mode: 'read' | 'write'; closed: boolean }>
    read(frameCount: number): Promise<AVAudioPCMBuffer>
    write(buffer: AVAudioPCMBuffer): Promise<void>
    seek(framePosition: number): Promise<void>
    close(): Promise<void>
  }

  namespace AVAudioConverter {
    interface Configuration { bitRate?: number; bitRateStrategy?: string; sampleRateConverterQuality?: number; sampleRateConverterAlgorithm?: string; primeMethod?: 'pre' | 'normal' | 'none'; primeInfo?: { leadingFrames: number; trailingFrames: number }; magicCookie?: Uint8Array | null; audioSyncPacketFrequency?: number; contentSource?: number; dynamicRangeControlConfiguration?: number; channelMap?: readonly number[]; downmix?: boolean; dither?: boolean }
    interface Input { buffer: AVAudioPCMBuffer | AVAudioCompressedBuffer; endOfStream?: boolean }
    interface Result { status: 'haveData' | 'inputRanDry' | 'endOfStream' | 'error'; buffer: AVAudioPCMBuffer | AVAudioCompressedBuffer }
  }
  class AVAudioConverter {
    private constructor()
    static create(input: AVAudioFormat, output: AVAudioFormat, options?: AVAudioConverter.Configuration): Promise<AVAudioConverter>
    readonly inputFormat: AVAudioFormat
    readonly outputFormat: AVAudioFormat
    getConfiguration(): Promise<AVAudioConverter.Configuration & { availableEncodeBitRates: readonly number[] | null; applicableEncodeBitRates: readonly number[] | null; availableEncodeSampleRates: readonly number[] | null; applicableEncodeSampleRates: readonly number[] | null; availableEncodeChannelLayoutTags: readonly number[] | null; maximumOutputPacketSize: number; primeInfo: { leadingFrames: number; trailingFrames: number } }>
    configure(options: AVAudioConverter.Configuration): Promise<void>
    /** A bounded conversion step; outputCapacity means PCM frames or compressed packets. Unrequested inputs remain queued for later calls. */
    convert(inputs: readonly AVAudioConverter.Input[], outputCapacity: number): Promise<AVAudioConverter.Result>
    reset(): Promise<void>
    dispose(): Promise<void>
  }

  namespace AVAudioEngine {
    type State = 'stopped' | 'prepared' | 'running' | 'paused' | 'interrupted' | 'needsRebuild' | 'disposed'
    interface Snapshot { state: State; isRunning: boolean; graphRevision: number; renderEpoch: number; manualMode: 'offline' | 'realtime' | null; manualSampleTime: number | null; pendingOperations: number }
    interface Capabilities { host: string; engine: boolean; deviceInput: boolean; deviceOutput: boolean; manualOffline: boolean; manualRealtime: boolean; audioUnitHosting: boolean; audioUnitUI: boolean; realtimeSafeNativeBlocks: boolean; limits: { channelBytes: number; channelObjects: number; pendingOperations: number; pendingTickets: number; streamBytes: number; copyBytes: number }; unavailableReasons: Readonly<Record<string, string>> }
    interface Event { type: 'state' | 'configurationChanged' | 'interruption' | 'mediaServicesReset' | 'error'; state: Snapshot; error?: AVAudio.Error; shouldResume?: boolean }
  }
  class AVAudioEngine {
    private constructor()
    static capabilities(): Promise<AVAudioEngine.Capabilities>
    static create(): Promise<AVAudioEngine>
    getState(): Promise<AVAudioEngine.Snapshot>
    getInputNode(): Promise<AVAudioInputNode>
    getOutputNode(): Promise<AVAudioOutputNode>
    getMainMixerNode(): Promise<AVAudioMixerNode>
    getAttachedNodes(): Promise<readonly AVAudioNode[]>
    attach(node: AVAudioNode): Promise<void>
    detach(node: AVAudioNode): Promise<void>
    connect(source: AVAudioNode, destination: AVAudioNode, options?: { fromBus?: number; toBus?: number; format?: AVAudioFormat | null }): Promise<void>
    connectMany(source: AVAudioNode, destinations: readonly AVAudio.ConnectionPoint[], options?: { fromBus?: number; format?: AVAudioFormat | null }): Promise<void>
    disconnectInput(node: AVAudioNode, bus?: number): Promise<void>
    disconnectOutput(node: AVAudioNode, bus?: number): Promise<void>
    getInputConnection(node: AVAudioNode, bus: number): Promise<AVAudio.ConnectionPoint | null>
    getOutputConnections(node: AVAudioNode, bus: number): Promise<readonly AVAudio.ConnectionPoint[]>
    prepare(): Promise<void>
    start(): Promise<void>
    pause(): Promise<void>
    stop(): Promise<void>
    reset(): Promise<void>
    dispose(): Promise<void>
    enableManualRendering(options: { mode: 'offline' | 'realtime'; format: AVAudioFormat; maximumFrameCount: number }): Promise<void>
    disableManualRendering(): Promise<void>
    renderOffline(frameCount: number): Promise<AVAudio.RenderResult>
    getManualRenderer(): Promise<AVAudioManualRenderer>
    setManualInput(options: AVAudio.PCMQueueOptions & { underflow?: 'silence' | 'insufficientData' }): Promise<AVAudioManualInput>
    exportAudio(options: AVAudio.ExportOptions): Promise<AVAudio.ExportTask>
    onEvent(listener: (event: AVAudioEngine.Event) => void): () => void
    /** MIDI routes are separate from audio connections. */
    connectMIDI(source: AVAudioNode, destinations: readonly AVAudioNode[], options?: { format?: AVAudioFormat }): Promise<void>
    disconnectMIDI(source: AVAudioNode, destinations?: readonly AVAudioNode[]): Promise<void>
  }

  class AVAudioNode {
    protected constructor()
    readonly id: string
    readonly kind: string
    readonly builtin: boolean
    getState(): Promise<{ attached: boolean; invalidated: boolean; inputBusCount: number; outputBusCount: number; latency: number; outputPresentationLatency: number }>
    getInputFormat(bus: number): Promise<AVAudioFormat>
    getOutputFormat(bus: number): Promise<AVAudioFormat>
    getInputBusName(bus: number): Promise<string | null>
    getOutputBusName(bus: number): Promise<string | null>
    getLastRenderTime(): Promise<AVAudioTime | null>
    getMixing(): Promise<AVAudio.MixingState>
    setMixing(properties: AVAudio.Mixing): Promise<void>
    installTap(options: AVAudio.ObservationOptions & { bus?: number; format?: AVAudioFormat }): Promise<AVAudio.Observation>
    removeTap(bus?: number): Promise<void>
    reset(): Promise<void>
    dispose(): Promise<void>
  }

  namespace AVAudioPlayerNode {
    type CompletionType = 'dataConsumed' | 'dataRendered' | 'dataPlayedBack'
    interface ScheduleOptions { at?: AVAudioTime; completionType?: CompletionType; loops?: boolean; interrupts?: boolean; interruptsAtLoop?: boolean }
  }
  class AVAudioPlayerNode extends AVAudioNode {
    static create(): Promise<AVAudioPlayerNode>
    scheduleBuffer(buffer: AVAudioPCMBuffer, options?: AVAudioPlayerNode.ScheduleOptions): Promise<AVAudio.PlaybackTicket>
    scheduleFile(file: AVAudioFile, options?: Pick<AVAudioPlayerNode.ScheduleOptions, 'at' | 'completionType'>): Promise<AVAudio.PlaybackTicket>
    scheduleSegment(file: AVAudioFile, options: Pick<AVAudioPlayerNode.ScheduleOptions, 'at' | 'completionType'> & { startingFrame: number; frameCount: number }): Promise<AVAudio.PlaybackTicket>
    prepare(frameCount: number): Promise<void>
    play(at?: AVAudioTime): Promise<void>
    pause(): Promise<void>
    stop(): Promise<void>
    isPlaying(): Promise<boolean>
    getPlayerTime(nodeTime: AVAudioTime): Promise<AVAudioTime | null>
    getNodeTime(playerTime: AVAudioTime): Promise<AVAudioTime | null>
  }

  class AVAudioMixerNode extends AVAudioNode { static create(): Promise<AVAudioMixerNode>; setOutputVolume(volume: number): Promise<void>; getOutputVolume(): Promise<number>; getNextAvailableInputBus(): Promise<number> }
  namespace AVAudioInputNode {
    interface VoiceProcessing { enabled?: boolean; bypassed?: boolean; automaticGainControl?: boolean; inputMuted?: boolean; ducking?: { advanced: boolean; level: 'default' | 'minimum' | 'medium' | 'maximum' } }
  }
  class AVAudioInputNode extends AVAudioNode {
    getVoiceProcessing(): Promise<Required<AVAudioInputNode.VoiceProcessing>>
    configureVoiceProcessing(configuration: AVAudioInputNode.VoiceProcessing): Promise<void>
    setSpeechActivityHandler(handler: ((event: 'started' | 'ended') => void) | null): Promise<void>
  }
  class AVAudioOutputNode extends AVAudioNode { getVoiceProcessingEnabled(): Promise<boolean> }
  class AVAudioSourceNode extends AVAudioNode implements AVAudio.PCMQueue {
    static create(options: AVAudio.PCMQueueOptions): Promise<AVAudioSourceNode>
    enqueue(buffer: AVAudioPCMBuffer): Promise<number>
    end(): Promise<void>
    drain(): Promise<void>
    close(): Promise<void>
    getStatistics(): Promise<AVAudio.StreamStatistics>
  }
  class AVAudioSinkNode extends AVAudioNode {
    static create(options: AVAudio.ObservationOptions & { format: AVAudioFormat }): Promise<AVAudioSinkNode>
    read(): Promise<AVAudio.ObservedPCM | null>
    close(): Promise<void>
    getStatistics(): Promise<AVAudio.StreamStatistics>
  }
  class AVAudioManualInput implements AVAudio.PCMQueue {
    private constructor()
    enqueue(buffer: AVAudioPCMBuffer): Promise<number>
    end(): Promise<void>
    drain(): Promise<void>
    close(): Promise<void>
    getStatistics(): Promise<AVAudio.StreamStatistics>
  }
  class AVAudioManualRenderer {
    private constructor()
    render(frameCount: number): Promise<AVAudio.RenderResult>
    dispose(): Promise<void>
  }

  class AVAudioUnit extends AVAudioNode {
    static findComponents(filter?: Partial<AVAudio.ComponentDescription>): Promise<readonly AVAudio.Component[]>
    static instantiate(description: AVAudio.ComponentDescription, options?: { outOfProcess?: boolean }): Promise<AVAudioUnit>
    getBypass(): Promise<boolean>
    setBypass(bypass: boolean): Promise<void>
    getComponent(): Promise<AVAudio.Component>
    getParameterTree(): Promise<AVAudio.ParameterGroup | null>
    getParameterValues(addresses?: readonly string[]): Promise<readonly { address: string; value: number }[]>
    setParameterValues(values: readonly { address: string; value: number }[]): Promise<void>
    getParameterString(address: string, value?: number): Promise<string>
    getParameterValue(address: string, text: string): Promise<number>
    scheduleParameterEvents(events: readonly AVAudio.ParameterEvent[]): Promise<void>
    /** Collects plugin-emitted native automation value/touch/release events. Ordinary value assignment need not emit these events; read current values with getParameterValues. */
    observeParameters(options?: { queueSize?: number }): Promise<AVAudio.ParameterObserver>
    getFactoryPresets(): Promise<readonly AVAudio.Preset[]>
    getUserPresets(): Promise<readonly AVAudio.Preset[]>
    setCurrentPreset(preset: AVAudio.Preset): Promise<void>
    getCurrentPreset(): Promise<AVAudio.Preset | null>
    saveUserPreset(preset: AVAudio.Preset): Promise<void>
    deleteUserPreset(number: number): Promise<void>
    /** Binary property-list encoding preserves native Data and integer values. */
    getStateData(options?: { forDocument?: boolean }): Promise<Uint8Array>
    setStateData(data: Uint8Array, options?: { forDocument?: boolean }): Promise<void>
    loadPreset(path: string): Promise<void>
    getBusState(): Promise<{ inputs: readonly { name: string | null; format: AVAudioFormat; enabled: boolean; maximumChannelCount: number }[]; outputs: readonly { name: string | null; format: AVAudioFormat; enabled: boolean; maximumChannelCount: number }[]; latency: number; tailTime: number; renderingOffline: boolean; renderResourcesAllocated: boolean }>
    requestView(): Promise<AVAudioUnitViewController | null>
  }
  class AVAudioUnitViewController { private constructor(); readonly id: string; dispose(): Promise<void> }

  class AVAudioUnitEffect extends AVAudioUnit {
    static createEffect(description: AVAudio.ComponentDescription): Promise<AVAudioUnitEffect>
    setBypass(bypass: boolean): Promise<void>
    getBypass(): Promise<boolean>
  }
  class AVAudioUnitGenerator extends AVAudioUnit {
    static createGenerator(description: AVAudio.ComponentDescription): Promise<AVAudioUnitGenerator>
    setBypass(bypass: boolean): Promise<void>
    getBypass(): Promise<boolean>
  }
  class AVAudioUnitTimeEffect extends AVAudioUnit {
    static createTimeEffect(description: AVAudio.ComponentDescription): Promise<AVAudioUnitTimeEffect>
    setBypass(bypass: boolean): Promise<void>
    getBypass(): Promise<boolean>
  }

  class AVAudioUnitEQ extends AVAudioUnitEffect {
    static create(options?: { numberOfBands?: number }): Promise<AVAudioUnitEQ>
    getEQ(): Promise<{ globalGain: number; bands: readonly AVAudioUnitEQ.Band[] }>
    setGlobalGain(decibels: number): Promise<void>
    configureBand(index: number, properties: Partial<AVAudioUnitEQ.Band>): Promise<void>
  }
  namespace AVAudioUnitEQ { interface Band { filterType: 'parametric' | 'lowPass' | 'highPass' | 'resonantLowPass' | 'resonantHighPass' | 'bandPass' | 'bandStop' | 'lowShelf' | 'highShelf' | 'resonantLowShelf' | 'resonantHighShelf'; frequency: number; bandwidth: number; gain: number; bypass: boolean } }
  class AVAudioUnitReverb extends AVAudioUnitEffect { static create(): Promise<AVAudioUnitReverb>; loadFactoryPreset(preset: 'smallRoom' | 'mediumRoom' | 'largeRoom' | 'mediumHall' | 'largeHall' | 'plate' | 'mediumChamber' | 'largeChamber' | 'cathedral' | 'largeRoom2' | 'mediumHall2' | 'mediumHall3' | 'largeHall2'): Promise<void>; configure(properties: { wetDryMix?: number; bypass?: boolean }): Promise<void> }
  class AVAudioUnitDelay extends AVAudioUnitEffect { static create(): Promise<AVAudioUnitDelay>; configure(properties: { delayTime?: number; feedback?: number; lowPassCutoff?: number; wetDryMix?: number; bypass?: boolean }): Promise<void> }
  class AVAudioUnitDistortion extends AVAudioUnitEffect { static create(): Promise<AVAudioUnitDistortion>; loadFactoryPreset(preset: number): Promise<void>; configure(properties: { preGain?: number; wetDryMix?: number; bypass?: boolean }): Promise<void> }
  class AVAudioUnitTimePitch extends AVAudioUnitTimeEffect { static create(): Promise<AVAudioUnitTimePitch>; configure(properties: { rate?: number; pitch?: number; overlap?: number; bypass?: boolean }): Promise<void> }
  class AVAudioUnitVarispeed extends AVAudioUnitTimeEffect { static create(): Promise<AVAudioUnitVarispeed>; configure(properties: { rate?: number; bypass?: boolean }): Promise<void> }

  class AVAudioUnitMIDIInstrument extends AVAudioUnit {
    static create(description: AVAudio.ComponentDescription): Promise<AVAudioUnitMIDIInstrument>
    startNote(note: number, velocity: number, channel?: number): Promise<void>
    stopNote(note: number, channel?: number): Promise<void>
    sendController(controller: number, value: number, channel?: number): Promise<void>
    sendProgramChange(program: number, options?: { bankMSB?: number; bankLSB?: number; channel?: number }): Promise<void>
    sendPitchBend(value: number, channel?: number): Promise<void>
    sendPressure(value: number, options?: { note?: number; channel?: number }): Promise<void>
    sendMIDIEvent(status: number, data1: number, data2?: number): Promise<void>
    sendSysEx(data: Uint8Array): Promise<void>
    sendUMP(words: Uint32Array): Promise<void>
    scheduleMIDI(data: Uint8Array, options: { sampleTime: number; cable?: number }): Promise<void>
    scheduleUMP(words: Uint32Array, options: { sampleTime: number; cable?: number }): Promise<void>
    allNotesOff(channel?: number): Promise<void>
  }
  class AVAudioUnitSampler extends AVAudioUnitMIDIInstrument {
    static create(): Promise<AVAudioUnitSampler>
    loadSoundBank(path: string, options: { program: number; bankMSB: number; bankLSB: number }): Promise<void>
    loadInstrument(path: string): Promise<void>
    loadAudioFiles(paths: readonly string[]): Promise<void>
  }

  class AVAudioSequencer {
    private constructor()
    static create(engine?: AVAudioEngine): Promise<AVAudioSequencer>
    load(path: string, options?: { preserveTracks?: boolean }): Promise<void>
    loadData(data: Uint8Array, options?: { preserveTracks?: boolean }): Promise<void>
    exportData(options?: { timeResolution?: number }): Promise<Uint8Array>
    write(path: string, options?: { timeResolution?: number; overwrite?: boolean }): Promise<void>
    getTracks(): Promise<readonly AVMusicTrack[]>
    getTempoTrack(): Promise<AVMusicTrack>
    getUserInfoData(): Promise<Uint8Array>
    reverseEvents(): Promise<void>
    observeUserEvents(options?: { queueSize?: number }): Promise<{ read(): Promise<readonly { track: AVMusicTrack; beat: number; data: Uint8Array; sequence: string; discontinuity: boolean }[] | null>; close(): Promise<void>; getStatistics(): Promise<AVAudio.EventStatistics> }>
    createTrack(): Promise<AVMusicTrack>
    removeTrack(track: AVMusicTrack): Promise<void>
    getState(): Promise<{ isPlaying: boolean; currentPositionInBeats: number; currentPositionInSeconds: number; rate: number; hostTime: string }>
    prepareToPlay(): Promise<void>
    start(): Promise<void>
    stop(): Promise<void>
    setPosition(options: { beats: number } | { seconds: number }): Promise<void>
    setRate(rate: number): Promise<void>
    secondsForBeats(beats: number): Promise<number>
    beatsForSeconds(seconds: number): Promise<number>
    hostTimeForBeats(beats: number): Promise<string>
    beatsForHostTime(hostTime: string): Promise<number>
    dispose(): Promise<void>
  }
  class AVMusicTrack {
    private constructor()
    readonly id: string
    getState(): Promise<AVAudio.TrackState>
    configure(properties: Partial<Omit<AVAudio.TrackState, 'lengthInSeconds' | 'timeResolution'>>): Promise<void>
    addEvents(events: readonly AVAudio.TimedEvent[]): Promise<void>
    getEvents(range?: { startBeat: number; endBeat: number }): Promise<readonly AVAudio.EnumeratedEvent[]>
    clear(range: { startBeat: number; endBeat: number }): Promise<void>
    cut(range: { startBeat: number; endBeat: number }): Promise<void>
    move(range: { startBeat: number; endBeat: number; byBeats: number }): Promise<void>
    copyEvents(source: AVMusicTrack, options: { startBeat: number; endBeat: number; insertAtBeat: number; mode?: 'copy' | 'merge' }): Promise<void>
  }

  namespace AVAudioEnvironmentNode {
    interface Configuration { listenerPosition?: AVAudio.Point3D; listenerVectorOrientation?: AVAudio.VectorOrientation; listenerAngularOrientation?: AVAudio.AngularOrientation; outputType?: number; outputVolume?: number; distanceAttenuation?: { model?: 'exponential' | 'inverse' | 'linear'; referenceDistance?: number; maximumDistance?: number; rolloffFactor?: number }; reverb?: { enabled?: boolean; level?: number; filter?: { frequency?: number; bandwidth?: number; gain?: number } } }
  }
  class AVAudioEnvironmentNode extends AVAudioNode {
    static create(): Promise<AVAudioEnvironmentNode>
    getConfiguration(): Promise<AVAudioEnvironmentNode.Configuration & { applicableRenderingAlgorithms: readonly number[]; nextAvailableInputBus: number }>
    configure(properties: AVAudioEnvironmentNode.Configuration): Promise<void>
    loadReverbPreset(preset: number): Promise<void>
  }

  /** iOS/iPadOS 27+ screen capture in a live main App script. The system picker authorizes shared content. */
  namespace ScreenCapture {
    const isSupported: boolean
    const isAvailable: boolean
    function getRecordingCapabilities(): ScreenCaptureRecordingCapabilities
    function createSession(options?: ScreenCaptureOptions): Promise<ScreenCaptureSession>
    function start(options?: ScreenCaptureOptions): Promise<ScreenCaptureSession>
    function capture(options?: ScreenCaptureCaptureOptions): Promise<ScreenCaptureImageFrame>
    function presentRecordingEditor(filePath: string): Promise<void>
  }

  type ScreenCaptureScope = "system" | "display" | "app"
  type ScreenCaptureState = "ready" | "starting" | "running" | "stopping" | "stopped" | "failed"
  type ScreenCaptureFrameStatus = "complete" | "idle" | "blank" | "suspended" | "started" | "stopped" | "unknown"

  interface ScreenCaptureOptions {
    scope?: ScreenCaptureScope
    picker?: { showsMicrophoneControl?: boolean; showsCameraControl?: boolean }
    configuration?: ScreenCaptureConfiguration
    signal?: import("scripting").AbortSignal
  }
  interface ScreenCaptureConfiguration {
    preset?: "hdrRecordingPreservedSDRHDR10"
    width?: number
    height?: number
    capturesAudio?: boolean
    sampleRate?: number
    channelCount?: number
    excludesCurrentProcessAudio?: boolean
    captureDynamicRange?: "sdr" | "hdrCanonicalDisplay"
  }
  interface ScreenCaptureCaptureOptions extends ScreenCaptureOptions {
    delayMs?: number
    timeoutMs?: number
    image?: ScreenCaptureImageOptions
  }
  interface ScreenCaptureReadOptions {
    timeoutMs?: number
    signal?: import("scripting").AbortSignal
  }
  interface ScreenCaptureImageOptions {
    maxDimension?: number
    dynamicRange?: "preserve" | "sdr"
  }
  interface ScreenCaptureSelection {
    readonly requestedScope: ScreenCaptureScope
    readonly style: "display" | "window" | "unknown"
    readonly contentRect: ScreenCaptureRect
    readonly pointPixelScale: number
    readonly isMicrophoneEnabled: boolean
    readonly isCameraEnabled: boolean
  }
  interface ScreenCaptureSession {
    readonly id: string
    readonly state: ScreenCaptureState
    readonly isCapturing: boolean
    readonly selection: ScreenCaptureSelection
    readonly configuration: Readonly<ScreenCaptureConfiguration>
    readonly timing: ScreenCaptureClockInfo
    readonly activity: "unknown" | "active" | "inactive"
    readonly closed: Promise<ScreenCaptureEnd>
    onStateChanged: ((state: ScreenCaptureState) => void) | null
    onFrameStatusChanged: ((status: ScreenCaptureFrameStatus) => void) | null
    onActivityChanged: ((activity: "active" | "inactive") => void) | null
    start(): Promise<void>
    stop(): Promise<ScreenCaptureEnd>
    nextFrame(options?: ScreenCaptureReadOptions & { image?: ScreenCaptureImageOptions }): Promise<ScreenCaptureImageFrame>
    latestFrame(options?: { maxAgeMs?: number; image?: ScreenCaptureImageOptions }): Promise<ScreenCaptureImageFrame | null>
    addVideoOutput(options?: ScreenCaptureVideoOutputOptions): Promise<ScreenCaptureVideoOutput>
    addAudioOutput(options: ScreenCaptureAudioOutputOptions): Promise<ScreenCaptureAudioOutput>
    addRecordingOutput(options: ScreenCaptureRecordingOptions): Promise<ScreenCaptureRecording>
    addClipBufferingOutput(): Promise<ScreenCaptureClipBuffer>
    addVideoEffectOutput(cameraDevice: AVCaptureDevice): Promise<ScreenCaptureVideoEffect>
    getStatistics(): ScreenCaptureStatistics
  }
  interface ScreenCaptureVideoOutput {
    readonly samples: AsyncIterable<ScreenCaptureVideoSample>
    readonly closed: Promise<ScreenCaptureOutputEnd>
    onError: ((error: ScreenCaptureError) => void) | null
    getStatistics(): ScreenCaptureOutputStatistics
    dispose(): Promise<void>
  }
  interface ScreenCaptureAudioOutput {
    readonly source: "system" | "microphone"
    readonly samples: AsyncIterable<ScreenCaptureAudioSample>
    readonly closed: Promise<ScreenCaptureOutputEnd>
    onError: ((error: ScreenCaptureError) => void) | null
    getStatistics(): ScreenCaptureOutputStatistics
    dispose(): Promise<void>
  }
  interface ScreenCaptureVideoOutputOptions {
    maxFPS?: number
    buffering?: ScreenCaptureBuffering
  }
  interface ScreenCaptureAudioOutputOptions {
    source: "system" | "microphone"
    buffering?: ScreenCaptureBuffering
  }
  interface ScreenCaptureBuffering {
    capacity?: number
    overflow?: "dropOldest" | "dropNewest" | "error"
  }
  interface ScreenCaptureRecordingCapabilities {
    readonly videoCodecs: readonly string[]
    readonly fileTypes: readonly string[]
  }
  interface ScreenCaptureRecordingOptions {
    filePath: string
    videoCodecType?: string
    outputFileType?: string
    mixesAudioWithMicrophone?: boolean
    overwrite?: boolean
  }
  interface ScreenCaptureRecording {
    readonly state: "prepared" | "recording" | "finishing" | "finished" | "failed"
    readonly recordedDuration: number
    readonly recordedFileSize: number
    readonly finished: Promise<ScreenCaptureFileResult>
    onStateChanged: ((state: ScreenCaptureRecording["state"]) => void) | null
    stop(): Promise<ScreenCaptureFileResult>
  }
  interface ScreenCaptureFileResult { filePath: string; duration: number; fileSize: number }
  interface ScreenCaptureClipBuffer {
    readonly state: "starting" | "buffering" | "stopping" | "stopped" | "failed"
    readonly maximumDuration: 15
    onStateChanged: ((state: ScreenCaptureClipBuffer["state"]) => void) | null
    onError: ((error: ScreenCaptureError) => void) | null
    exportClip(options: { filePath: string; duration: number; overwrite?: boolean }): Promise<ScreenCaptureFileResult>
    stop(): Promise<void>
  }
  interface ScreenCaptureVideoEffect {
    readonly state: "prepared" | "starting" | "active" | "stopped" | "failed"
    readonly cameraDevice: AVCaptureDevice
    onStateChanged: ((state: ScreenCaptureVideoEffect["state"]) => void) | null
    onError: ((error: ScreenCaptureError) => void) | null
    setCameraDevice(device: AVCaptureDevice): Promise<void>
    stop(): Promise<void>
  }

  interface ScreenCaptureRect { x: number; y: number; width: number; height: number }
  interface ScreenCaptureTime {
    value: bigint; timescale: number; epoch: bigint; flags: number
    seconds: number | null
  }
  interface ScreenCaptureSampleTiming {
    presentationTime: ScreenCaptureTime
    decodeTime: ScreenCaptureTime
    duration: ScreenCaptureTime
    hostTimeSeconds: number | null
  }
  interface ScreenCaptureClockInfo {
    readonly kind: "host" | "other" | "unavailable"
    currentTime(): ScreenCaptureTime | null
  }
  interface ScreenCaptureVideoMetadata {
    readonly status: ScreenCaptureFrameStatus
    readonly displayTime: bigint | null
    readonly scaleFactor: number | null
    readonly contentScale: number | null
    readonly contentRect: ScreenCaptureRect | null
    readonly screenRect: ScreenCaptureRect | null
    readonly videoOrientation: number | null
  }
  interface ScreenCaptureVideoFormat {
    readonly width: number; readonly height: number
    readonly pixelFormat: string
    readonly pixelFormatCode: number
    readonly planeCount: number
    readonly bitDepth: number | null
    readonly attachments: Readonly<Record<string, ScreenCaptureAttachmentValue>>
  }
  type ScreenCaptureAttachmentValue = null | boolean | number | string | bigint | Data
    | readonly ScreenCaptureAttachmentValue[] | { readonly [key: string]: ScreenCaptureAttachmentValue }
  interface ScreenCaptureVideoSample {
    readonly sequence: number
    readonly timing: ScreenCaptureSampleTiming
    readonly metadata: ScreenCaptureVideoMetadata
    readonly format: ScreenCaptureVideoFormat | null
    readonly hasImage: boolean
    readonly disposed: boolean
    toImage(options?: ScreenCaptureImageOptions): Promise<UIImage>
    /** Independently retains a complete native sample for timestamped playback. iOS 27+. */
    toMediaSample(): MediaSample
    copyPixelPlanes(): Promise<readonly ScreenCapturePixelPlane[]>
    dispose(): void
  }
  interface ScreenCapturePixelPlane {
    data: Data; width: number; height: number; bytesPerRow: number
  }
  interface ScreenCaptureAudioFormat {
    sampleRate: number; formatID: string; formatFlags: number
    bytesPerPacket: number; framesPerPacket: number; bytesPerFrame: number
    channelsPerFrame: number; bitsPerChannel: number
    channelLayout: Data | null
  }
  interface ScreenCaptureAudioSample {
    readonly source: "system" | "microphone"
    readonly sequence: number
    readonly timing: ScreenCaptureSampleTiming
    readonly format: ScreenCaptureAudioFormat
    readonly sampleCount: number
    readonly discontinuity: boolean | null
    readonly disposed: boolean
    copyAudioBuffers(): Promise<readonly { numberChannels: number; data: Data }[]>
    dispose(): void
  }
  interface ScreenCaptureImageFrame {
    readonly image: UIImage
    readonly sequence: number
    readonly timing: ScreenCaptureSampleTiming
    readonly metadata: ScreenCaptureVideoMetadata
    readonly sourceFormat: ScreenCaptureVideoFormat
  }
  interface ScreenCaptureEnd {
    reason: "stopped" | "userStopped" | "systemStopped" | "aborted" | "ownerDisposed" | "failed"
    error: ScreenCaptureError | null
    recordings: readonly ScreenCaptureRecordingCompletion[]
  }
  interface ScreenCaptureRecordingCompletion {
    result: ScreenCaptureFileResult | null
    error: ScreenCaptureError | null
  }
  interface ScreenCaptureOutputEnd { reason: "disposed" | "sessionEnded" | "failed"; error: ScreenCaptureError | null }
  interface ScreenCaptureError extends Error {
    code: ScreenCaptureErrorCode
    nativeDomain?: string; nativeCode?: number
    cleanupError?: ScreenCaptureError
  }
  type ScreenCaptureErrorCode = "unsupportedOS" | "unsupportedContext" | "notForeground"
    | "systemUnavailable" | "pickerBusy" | "invalidArgument" | "userCancelled" | "aborted"
    | "scopeMismatch" | "notSupported" | "permissionDenied" | "invalidState"
    | "consumerBusy" | "timeout" | "sessionEnded" | "startFailed" | "captureFailed"
    | "stopFailed" | "outputFailed" | "bufferOverflow" | "fileExists" | "fileIO"
    | "conversionUnsupported" | "resourceBusy" | "accessDenied"
    | "ERR_PRO_REQUIRED" | "SCRIPT_API_ACCESS_DENIED" | "SCRIPT_PERMISSION_PERSISTENCE_FAILED" | "EACCES"
  interface ScreenCaptureOutputStatistics {
    receivedSamples: number; deliveredSamples: number; droppedSamples: number
    queuedSamples: number; retainedSamples: number; retainedBytes: number | null
  }
  interface ScreenCaptureStatistics {
    videoSamples: number; systemAudioSamples: number; microphoneSamples: number
    outputs: readonly ScreenCaptureOutputStatistics[]
    lastFrameStatus: ScreenCaptureFrameStatus | null
  }

  /** Internal native asset transform. Usage and lifecycle: dedicated AssetCrypto spec. */
  namespace __AssetCrypto__ {
    interface OpenOptions {
      format: "tfLegacy"
      dpInfo: Data
      guid: Data
      expectedByteCount: number
    }
    interface CloseOptions { abort?: boolean }
    interface Session {
      update(data: Data): Promise<Data>
      close(options?: CloseOptions): Promise<Data>
    }
    type ErrorCode = "INVALID_CONFIGURATION" | "INVALID_STATE" | "INPUT_TOO_LARGE" | "LENGTH_MISMATCH" | "DECRYPTION_FAILED" | "BUSY" | "ERR_PRO_REQUIRED"
    interface CryptoError extends Error { code: ErrorCode }
    function openDecryptor(options: OpenOptions): Promise<Session>
  }


  /** Foreground App-only VoiceOver announcements. No import is required. */
  namespace Accessibility {
    /**
     * Submits an announcement without moving accessibility focus.
     * Resolves true when submitted to the system, not when heard or finished.
     * Resolves false when VoiceOver is off, the App is inactive, or this script environment is ineligible.
     * Supported in live, non-minimized App entry, Home UI, and assistant-tool contexts.
     * Rejects TypeError for non-string or whitespace-only input. Await before exiting the script.
     * Disposing the script cancels pending work; no completion runs in the disposed context.
     */
    function announce(message: string): Promise<boolean>
  }

  interface BonjourService { readonly name: string; readonly type: string; readonly domain: string }
  interface BonjourPublication extends BonjourService { readonly port: number; stop(): void }
  interface BonjourBrowser { stop(): void }
  interface BonjourResolvedService extends BonjourService {
    readonly hostname: string
    readonly port: number
    readonly addresses: ReadonlyArray<{ address: string; family: "IPv4" | "IPv6" }>
    readonly txtRecord: Readonly<Record<string, Uint8Array>>
  }
  /** App runtime, main JS queue. Only service types declared by Scripting, in local., are supported. */
  const Bonjour: {
    readonly supportedServiceTypes: readonly string[]
    publish(options: {name: string; type: string; port: number; txtRecord?: Record<string, string | Uint8Array>; includePeerToPeer?: boolean}): Promise<BonjourPublication>
    browse(options: {type: string; includePeerToPeer?: boolean; onFound: (service: BonjourService) => void; onRemoved?: (service: BonjourService) => void; onError?: (error: Error & {code?: string}) => void}): BonjourBrowser
    /** timeout is in milliseconds, 100...60000 (default 10000). */
    resolve(service: BonjourService, options?: {timeout?: number; includePeerToPeer?: boolean}): Promise<BonjourResolvedService>
  }
  type Without<T, U> = {
    [P in Exclude<keyof T, keyof U>]?: never
  }

  type XOR<T, U> =
    | (T & Without<U, T>)
    | (U & Without<T, U>)

  /**
   * The console object provides access to the debugging console pop-up view.
   */
  const console: {
    /**
     * Outputs a message to the console pop-up view.
     */
    log(...args: any[]): void
    /**
     * Outputs a message to the console pop-up view at the "warn" log level.
     */
    warn(...args: any[]): void
    /**
     * Outputs a message to the console pop-up view at the "error" log level.
     */
    error(...args: any[]): void
    /**
     * Clears the console if possible.
     */
    clear(): void
    /**
     * Present a console pop-up view.
     * This method allows you to view the printed console messages. When your script does not have any UI to display, but you want to view the script running log, please call this method. Promise will resolve after the pop-up view is dismissed.
     */
    present(): Promise<void>
  }

  /**
   * Start a timer, the callback function will be executed after the specified time interval. Returns a number timer id.
   */
  const setTimeout: <Args extends unknown[]>(callback: (...args: Args) => void, timeout?: number, ...args: Args) => number
  /** Repeats on the script queue; ticks can be delayed or coalesced while busy or suspended. */
  const setInterval: <Args extends unknown[]>(callback: (...args: Args) => void, interval?: number, ...args: Args) => number
  /**
   * Stop a timer by a given timer id.
   */
  const clearTimeout: (timerId: number | { [Symbol.toPrimitive](): number } | undefined) => void
  const clearInterval: (timerId: number | { [Symbol.toPrimitive](): number } | undefined) => void

  /**
   * Provides the information abouts the device, also some methods to use the capabilities of the device.
   *
   */
  /** Public main-App script services and same-script entry/extension requests. Global; no import required. */
  namespace ScriptSession {
    type Value = null | boolean | number | string | Value[] | { [key: string]: Value }
    interface RequestInfo {
      readonly id: string
      /** Immediate caller. Empty env means an older extension did not supply it. Not an authorization token. */
      readonly caller: { readonly name: string; readonly env: string }
      readonly source: "scriptSessionCall" | "scriptSessionRequest"
    }
    interface ServiceRequest extends RequestInfo {}
    /** One public serial handler per script. Duplicate registration throws; replies keep the script alive. */
    function serve(handler: (message: Value, request: ServiceRequest) => Value | void | Promise<Value | void>): string
    /** Main-App JS only. Reuses a server or starts index.tsx once, waiting up to 10 seconds for serve. Total timeout defaults to 30000 ms, range 100...300000. */
    function call<T extends Value = Value>(options: { name: string; message: Value; timeout?: number }): Promise<T>
    /** Registers only from the main App index/home_screen/camera_control. Returns a fresh ID; persist it for other entries. */
    function register(handler: (message: Value, request: RequestInfo) => Value | void | Promise<Value | void>): string
    /** No autolaunch, wake or keep-alive. 64 KiB JSON; timeout defaults to 10000 ms, range 100...30000, including sleep. */
    function request<T extends Value = Value>(sessionID: string, message: Value, options?: { timeout?: number }): Promise<T>
    /** Only the registering context can unregister. Script exit also closes the session. */
    function unregister(sessionID: string): void
  }

  namespace Device {
    /** Device physical memory in bytes, not the current process memory limit. */
    const physicalMemory: number
    /** Current host process memory footprint in bytes; null if the query fails. Includes other scripts and host allocations. Read on demand; avoid tight polling. */
    const processMemoryUsage: number | null
    /** Advisory bytes remaining before the current process reaches its current memory limit, not device-wide free RAM. Read fresh; 0 can also mean unavailable or the limit is exceeded. */
    const availableMemory: number
    /** Scripting host App version (CFBundleShortVersionString), or an empty string if unavailable. No import required. */
    const appVersion: string
    /** Scripting host App build number (CFBundleVersion), preserved as a string; empty if unavailable. */
    const appBuildNumber: string
    /**
     * A type that represents the orientation of the device.
     */
    type Orientation =
      | "portrait"
      | "portraitUpsideDown"
      | "landscapeLeft"
      | "landscapeRight"
      | "faceUp"
      | "faceDown"
      | "unknown"

    type InterfaceOrientation =
      | "portrait"
      | "portraitUpsideDown"
      | "landscape"
      | "landscapeLeft"
      | "landscapeRight"
      | "all"
      | "allButUpsideDown"

    /**
     * Network interface information
     */
    type NetworkInterface = {
      address: string
      netmask: string | null
      family: 'IPv4' | 'IPv6'
      mac: string | null
      isInternal: boolean
      cidr: string | null
    }

    /**
     * A type that represents the state of the battery.
     */
    type BatteryState = "full" | "charging" | "unplugged" | "unknown"

    /**
     * Model of the device, e.g. "iPhone".
     */
    const model: string
    /**
     * Localized model of the device, e.g. "iPhone".
     */
    const localizedModel: string
    /**
     * The current version of the operating system.
     */
    const systemVersion: string
    /**
     * The name of the operating system running on the device.
     */
    const systemName: string
    const isiPad: boolean
    const isiPhone: boolean
    const screen: {
      width: number
      height: number
      scale: number
    }

    /**
     * The current state of the battery.
     */
    const batteryState: BatteryState

    /**
     * The current level of the battery.
     */
    const batteryLevel: number

    /**
     * A boolean value that indicates whether the proximity sensor is close to the user.
     */
    const proximityState: boolean

    /**
     * Whether the device is in a landscape orientation.
     */
    const isLandscape: boolean

    /**
     * Whether the device is in a portrait orientation.
     */
    const isPortrait: boolean

    /**
     * Whether the device is in a flat orientation.
     */
    const isFlat: boolean
    /**
     * The current orientation of the device.
     */
    const orientation: Orientation

    /**
     * The current color scheme of the device.
     */
    const colorScheme: ColorScheme
    /**
     * A boolean value that indicates whether the process is an iPhone or iPad app running on a Mac.
     */
    const isiOSAppOnMac: boolean
    /**
     * The current locale used by the system, such as `"en_US"`.
     */
    const systemLocale: string
    /**
     * User preferred languages, such as `["en-US", "zh-Hans-CN"]`.
     */
    const preferredLanguages: string[]
    /**
     * User preferred locales, such as `["en-US", "zh-Hans-CN"]`.
     * @deprecated Use `Device.preferredLanguages` instead.
     */
    const systemLocales: string[]
    /**
     * The current locale language tag, such as `"en-US"`
     */
    const systemLanguageTag: string
    /**
     * The current locale language code, such as `"en"`
     */
    const systemLanguageCode: string
    /**
     * The current locale country code, such as `"US"`
     */
    const systemCountryCode: string | undefined
    /**
     * The current locale script code, such as `"Hans"` of `"zh_CN_Hans"`
     */
    const systemScriptCode: string | undefined

    /**
     * Whether **this script** currently holds the wake lock.
     *
     * The wake lock is shared by the whole app and each holder is tracked
     * separately, so this reports only what your own script requested — it
     * stays `false` when the screen is being kept awake by something else.
     */
    const isWakeLockEnabled: Promise<boolean>

    /**
     * The user configured interface orientations. You can reset the `supportedInterfaceOrientations` to this value.
     */
    const userConfiguredInterfaceOrientations: InterfaceOrientation[]

    /**
     * The supported interface orientations for the app.
     * Currently, this property is only available on iPhone.
     */
    var supportedInterfaceOrientations: InterfaceOrientation[]

    /**
     * Enable or disable the wakelock. This method is only available in Scripting app.
     *
     * The lock is held per script: disabling it only drops your own script's
     * hold, and the screen keeps staying awake if another script or an app
     * screen still needs it.
     * @param enabled Whether to enable or disable the wake lock.
     */
    function setWakeLockEnabled(enabled: boolean): void

    /**
     * Add a battery state listener.
     * @param callback The callback function to be called when the battery state changes.
     */
    function addBatteryStateListener(callback: (state: BatteryState) => void): void
    /**
     * Remove a battery state listener.
     * @param callback The callback function to be removed. If callback is not specified, all battery state listeners will be removed.
     */
    function removeBatteryStateListener(callback?: (state: BatteryState) => void): void
    /**
     * Add a battery level listener. 
     * @param callback The callback function to be called when the battery level changes.
     */
    function addBatteryLevelListener(callback: (level: number) => void): void
    /**
     * Remove a battery level listener.
     * @param callback The callback function to be removed. If callback is not specified, all battery level listeners will be removed.
     */
    function removeBatteryLevelListener(callback?: (level: number) => void): void

    /**
     * Add an orientation change listener. You should call this method first to begin the orientation observation.
     * This only works when your device has disabled the orientation lock.
     * @param callback The callback function to be called when the orientation changes.
     */
    function addOrientationListener(callback: (orientation: Orientation) => void): void
    /**
     * Remove an orientation change listener. If callback is not specified, all orientation change listeners will be removed and the orientation observation will be stopped.
     * This only works when your device has disabled the orientation lock.
     * @param callback The callback function to be removed.
     */
    function removeOrientationListener(callback?: (orientation: Orientation) => void): void
    /**
     * Add a proximity state listener.
     * @param callback The callback function to be called when the proximity state changes.
     */
    function addProximityStateListener(callback: (state: boolean) => void): void
    /**
     * Remove a proximity state listener.
     * @param callback The callback function to be removed. If callback is not specified, all proximity state listeners will be removed.
     */
    function removeProximityStateListener(callback?: (state: boolean) => void): void

    /**
     * Get the network interfaces of the device.
     * @returns A dictionary of network interfaces, where the key is the interface name and the value is an array of network interface objects.
     */
    function networkInterfaces(): Record<string, NetworkInterface[]>
  }

  /**
   * This enum represents the compression algorithms that can be used to compress data.
   * It is used in the `Data` class to specify the compression algorithm to use when compressing data.
   * The values are:
   * - `lzfse`: LZFSE compression algorithm, which is a fast and efficient compression algorithm.
   * - `lz4`: LZ4 compression algorithm, which is a fast and efficient compression algorithm.
   * - `lzma`: LZMA compression algorithm, which is a high compression ratio algorithm.
   * - `zlib`: Zlib compression algorithm, which is a widely used compression algorithm.
   */
  enum CompressionAlgorithm {
    lzfse = 0,
    lz4 = 1,
    lzma = 2,
    zlib = 3
  }

  type Encoding = "utf-8" |
    "utf8" |
    "utf-16" |
    "utf16" |
    "ascii" |
    "utf32" |
    "utf-32" |
    "iso2022JP" |
    "isoLatin1" |
    "japaneseEUC" |
    "macOSRoman" |
    "nextstep" |
    "nonLossyASCII" |
    "shiftJIS" |
    "symbol" |
    "unicode" |
    "utf16BigEndian" |
    "utf16LittleEndian" |
    "utf32BigEndian" |
    "utf32LittleEndian" |
    "windowsCP1250" |
    "windowsCP1251" |
    "windowsCP1252" |
    "windowsCP1253" |
    "windowsCP1254" |
    "gbk" |
    "gb18030"

  /**
   * This class represents the binary data, it provides some methods to convert the data to different formats.
   * It is used to represent the data in a more convenient way, such as converting to base64 or hex string, or reading from a file.
   */
  class Data {
    private constructor()
    /**
     * The length of the data in bytes.
     */
    readonly size: number
    /**
     * Sets a region of the data buffer to 0.
     * @param startIndex The start index of the region to reset.
     * @param endIndex The end index of the region to reset.
     * @throws an error if the startIndex or endIndex is out of bounds.
     */
    resetBytes(startIndex: number, endIndex: number): void
    /**
     * Creates a new data buffer by removing the specified number of bytes from the beginning of the original buffer.
     * @param amount The number of bytes to strip from the input data buffer. The value must be nonnegative and less than the original data buffer's length.
     * @returns Returns a new data buffer created by removing the given number of bytes from the front of the original buffer.
     * @throws an error if amount is negative or is at least the buffer length.
     */
    advanced(amount: number): Data
    /**
     * Replace a range of bytes in the data with the bytes from another data object.
     * @param startIndex The start index of the range to replace.
     * @param endIndex The end index of the range to replace.
     * @param data The data to replace the range with.
     * @throws an error if the startIndex or endIndex is out of bounds.
     */
    replaceSubrange(startIndex: number, endIndex: number, data: Data): void
    /**
     * Use this method to compress in-memory data when you want to reduce memory usage and can afford the time to compress and decompress it. If your data object is already in a compressed format, such as media formats like JPEG images or AAC audio, additional compression may provide minimal or no reduction in memory usage.
     * @param algorithm An algorithm used to compress the data.
     * @returns Returns a new data object by compressing the data object’s bytes. 
     * @throws an error if the data is empty or cannot be compressed.
     */
    compressed(algorithm: CompressionAlgorithm): Data
    /**
     * Use this method to inflate in-memory data when you need uncompressed bytes. Specify the same algorithm used to compress the data to successfully decompress it.
     * @param algorithm An algorithm used to decompress the data.
     * @returns Returns a new data object by decompressing the data object’s bytes.
     * @throws an error if the data is empty or cannot be decompressed.
     */
    decompressed(algorithm: CompressionAlgorithm): Data
    /**
     * Get a sub-data from the data.
     * Indices follow JavaScript slice semantics: negative offsets count from the end,
     * out-of-range offsets are clamped, and an end before the start returns empty Data.
     * @param start The start index of the sub-data, defaults to 0.
     * @param end The end index of the sub-data, defaults to the end of the data.
     * @returns Returns a new Data instance containing the bytes from start to end, or a new Data instance if no parameters are provided.
     */
    slice(start?: number, end?: number): Data
    /**
     * Append another Data instance to this data.
     * @param other The Data instance to append.
     */
    append(other: Data): void
    /**
     * Get a byte array of the data.
     * @returns Returns a `Uint8Array` containing the bytes of the data, or `null` if the data is empty or cannot be converted to bytes.
     * @deprecated Use `toUint8Array()` instead.
     */
    getBytes(): Uint8Array | null

    /**
     * Get a byte array of the data.
     * @returns Returns a `Uint8Array` containing the bytes of the data, or `null` if the data is empty or cannot be converted to bytes.
     */
    toUint8Array(): Uint8Array | null
    /**
     * Get an ArrayBuffer of the data.
     * @returns Returns an `ArrayBuffer` containing the bytes of the data, or `null` if the data is empty or cannot be converted to bytes.
     */
    toArrayBuffer(): ArrayBuffer
    /**
     * Get a base64 encoded string of the data.
     */
    toBase64String(): string
    /**
     * Get a hex encoded string of the data.
     */
    toHexString(): string
    /**
     * Get a string representation of the data.
     * @param encoding The encoding of the string, defaults to `utf-8`.
     * @returns Returns a string representation of the data, or `null` if the data is empty or cannot be converted to a string.
     */
    toRawString(encoding?: Encoding): string | null
    /**
     * Get a decoded string representation of the data.
     * @param encoding The encoding of the string, defaults to `utf-8`.
     * @returns Returns a decoded string representation of the data, it will replace any bad characters with the Unicode replacement character.
     */
    toDecodedString(encoding?: "utf8" | "ascii"): string
    /**
     * Get an array of integers representing the bytes of the data.
     * @returns Returns an array of integers representing the bytes of the data.
     */
    toIntArray(): number[]
    /**
     * Create a new Data instance from an array of integers.
     * @param array The array of integers to convert to data.
     * @returns Returns a new Data instance containing the bytes of the integer array.
     */
    static fromIntArray(array: number[]): Data
    /**
     * Create a new Data instance from a string.
     * @param string The string to convert to data.
     * @param encoding The encoding of the string, defaults to `utf-8`.
     * @returns Returns a new Data instance containing the bytes of the string, or `null` if the string is empty or cannot be converted to bytes.
     * @deprecated Use `Data.fromRawString` instead.
     */
    static fromString(string: string, encoding?: Encoding): Data | null
    /**
     * Create a new Data instance from a raw string.
     * @param string The string to convert to data.
     * @param encoding The encoding of the string, defaults to `utf-8`.
     * @returns Returns a new Data instance containing the bytes of the string, or `null` if the string is empty or cannot be converted to bytes.
     */
    static fromRawString(string: string, encoding?: Encoding): Data | null
    /**
     * Create a new Data instance from a file path.
     * @param filePath The path to the file to read.
     * @returns Returns a new Data instance containing the bytes of the file, or `null` if the file does not exist or cannot be read.
     */
    static fromFile(filePath: string): Data | null
    /**
     * Create a new Data instance from an ArrayBuffer.
     * @param arrayBuffer The ArrayBuffer to convert to Data.
     * @returns Returns a new Data instance containing the bytes of the ArrayBuffer, or `null` if the ArrayBuffer is empty or cannot be converted to bytes.
     */
    static fromArrayBuffer(arrayBuffer: ArrayBuffer): Data | null
    /**
     * Create a new Data instance from a Uint8Array.
     * @param byteArray The Uint8Array to convert to Data.
     * @returns Returns a new Data instance containing the bytes of the Uint8Array, or `null` if the Uint8Array is empty or cannot be converted to bytes.
     */
    static fromUint8Array(byteArray: Uint8Array): Data | null
    /**
     * Create a new Data instance from a base64 encoded string.
     * @param base64Encoded The base64 encoded string to convert to Data.
     * @returns Returns a new Data instance containing the bytes of the base64 encoded string, or `null` if the string is empty or cannot be converted to bytes.
     */
    static fromBase64String(base64Encoded: string): Data | null
    /**
     * Create a new Data instance from a hex encoded string.
     * @param hexEncoded The hex encoded string to convert to Data.
     * @returns Returns a new Data instance containing the bytes of the hex encoded string, or `null` if the string is empty or cannot be converted to bytes.
     */
    static fromHexString(hexEncoded: string): Data | null
    /**
     * Create a new Data instance from an image.
     * @param image The image to convert to Data.
     * @param compressionQuality The compression quality of the image, defaults to 1.0 (highest quality). This parameter is only used for JPEG images.
     * @returns Returns a new Data instance containing the bytes of the image, or `null` if the image is empty or cannot be converted to bytes.
     */
    static fromJPEG(image: UIImage, compressionQuality?: number): Data | null
    /**
     * Create a new Data instance from a PNG image.
     * @param image The image to convert to Data.
     * @returns Returns a new Data instance containing the bytes of the PNG image, or `null` if the image is empty or cannot be converted to bytes.
     */
    static fromPNG(image: UIImage): Data | null
    /**
     * Combine multiple Data instances into a single Data instance.
     * @param dataList A list of Data instances to combine into a single Data instance.
     * @return Returns a new Data instance containing the combined bytes of all Data instances in the list, or `null` if the list is empty or all Data instances are empty.
     */
    static combine(dataList: Data[]): Data
  }

  /**
   * A module for encrypting data using various algorithms.
   */
  namespace Crypto {
    /**
     * Generates a symmetric key for encryption.
     * @param size The size of the symmetric key in bits. Defaults to 256 bits.
     * @returns A Data object containing the generated symmetric key.
     */
    function generateSymmetricKey(size?: number): Data

    /**
     * Encrypts the given data using the MD5 algorithm.
     * @param data The data to encrypt.
     * @returns A Data object containing the encrypted data.
     * @example
     * ```ts
     * const data = Data.fromString("Hello, world!")
     * const result = Crypto.md5(data).toHexString()
     * ```
     */
    function md5(data: Data): Data

    /**
     * Encrypts the given data using the SHA-1 algorithm.
     * @param data The data to encrypt.
     * @returns A Data object containing the encrypted data.
     * @example
     * ```ts
     * const data = Data.fromString("Hello, world!")
     * const result = Crypto.sha1(data).toHexString()
     * ```
     */
    function sha1(data: Data): Data

    /**
     * Encrypts the given data using the SHA-256 algorithm.
     * @param data The data to encrypt.
     * @returns A Data object containing the encrypted data.
     * @example
     * ```ts
     * const data = Data.fromString("Hello, world!")
     * const result = Crypto.sha256(data).toHexString()
     * ```
     */
    function sha256(data: Data): Data

    /**
     * Encrypts the given data using the SHA-384 algorithm.
     * @param data The data to encrypt.
     * @returns A Data object containing the encrypted data.
     * @example
     * ```ts
     * const data = Data.fromString("Hello, world!")
     * const result = Crypto.sha384(data).toHexString()
     * ```
     */
    function sha384(data: Data): Data

    /**
     * Encrypts the given data using the SHA-512 algorithm.
     * @param data The data to encrypt.
     * @returns A Data object containing the encrypted data.
     */
    function sha512(data: Data): Data

    /**
     * Encrypts the given data using the HMAC-MD5 algorithm with the specified key.
     * @param data The data to encrypt.
     * @param key The key to use for encryption.
     * @return A Data object containing the encrypted data.
     * @example
     * ```ts
     * const data = Data.fromString("Hello, world!")
     * const key = Crypto.generateSymmetricKey(256)
     * const result = Crypto.hmacMD5(data, key).toHexString()
     * ```
     */
    function hmacMD5(data: Data, key: Data): Data

    /**
     * Encrypts the given data using the HMAC-SHA1 algorithm with the specified key.
     * @param data The data to encrypt.
     * @param key The key to use for encryption.
     * @return A Data object containing the encrypted data.
     */
    function hmacSHA1(data: Data, key: Data): Data

    /**
     * Encrypts the given data using the HMAC-SHA224 algorithm with the specified key.
     * @param data The data to encrypt.
     * @param key The key to use for encryption.
     * @return A Data object containing the encrypted data.
     */
    function hmacSHA224(data: Data, key: Data): Data

    /**
     * Encrypts the given data using the HMAC-SHA256 algorithm with the specified key.
     * @param data The data to encrypt.
     * @param key The key to use for encryption.
     * @return A Data object containing the encrypted data.
     */
    function hmacSHA256(data: Data, key: Data): Data

    /**
     * Encrypts the given data using the HMAC-SHA384 algorithm with the specified key.
     * @param data The data to encrypt.
     * @param key The key to use for encryption.
     * @return A Data object containing the encrypted data.
     */
    function hmacSHA384(data: Data, key: Data): Data

    /**
     * Encrypts the given data using the HMAC-SHA512 algorithm with the specified key.
     * @param data The data to encrypt.
     * @param key The key to use for encryption.
     * @return A Data object containing the encrypted data.
     */
    function hmacSHA512(data: Data, key: Data): Data

    /**
     * Encrypts the given data using the AES-GCM algorithm with the specified key.
     * @param data The data to encrypt.
     * @param key The key to use for encryption.
     * @param options Optional parameters for encryption, such as initialization vector (iv) and additional authenticated data (aad).
     * @returns A Data object containing the encrypted data, or null if encryption fails.
     */
    function encryptAESGCM(data: Data, key: Data, options?: {
      iv?: Data
      aad?: Data
    }): Data | null

    /**
     * Decrypts the given data using the AES-GCM algorithm with the specified key.
     * @param data The data to decrypt.
     * @param key The key to use for decryption.
     * @param aad Optional additional authenticated data (aad) used during encryption.
     * @returns A Data object containing the decrypted data, or null if decryption fails.
     */
    function decryptAESGCM(data: Data, key: Data, aad?: Data): Data | null
  }

  /**
   * A module for generating UUID string.
   */
  namespace UUID {
    /**
     * Generate a UUID string.
     */
    function string(): string
  }

  /**
   * A class for creating UIImageSymbolConfiguration instances.
   * These instances can be used to configure the appearance of a symbol image.
   */
  class UIImageSymbolConfiguration {
    private constructor()
    static preferringMonochrome(): UIImageSymbolConfiguration
    static preferringMulticolor(): UIImageSymbolConfiguration
    static scale(value: "default" | "large" | "medium" | "small" | "unspecified"): UIImageSymbolConfiguration
    static weight(value: "ultraLight" | "thin" | "light" | "regular" | "medium" | "semibold" | "bold" | "heavy" | "black"): UIImageSymbolConfiguration
    static pointSize(value: number): UIImageSymbolConfiguration
    static paletteColors(value: Color[]): UIImageSymbolConfiguration
    static hierarchicalColor(value: Color): UIImageSymbolConfiguration
    static variableValueMode(value: "automatic" | "color" | "draw"): UIImageSymbolConfiguration
    static colorRenderingMode(value: "automatic" | "flat" | "gradient"): UIImageSymbolConfiguration
    static locale(identifier: string): UIImageSymbolConfiguration
  }

  /**
   * A color extracted from an image. Components are 0..1; `hex` is a `"#RRGGBBAA"` string that can
   * be used directly anywhere a `Color` is expected.
   */
  type RGBAColor = {
    /** Red component, 0..1. */
    red: number
    /** Green component, 0..1. */
    green: number
    /** Blue component, 0..1. */
    blue: number
    /** Alpha component, 0..1. */
    alpha: number
    /** `"#RRGGBBAA"` hex string, usable directly as a `Color`. */
    hex: string
  }

  /**
   * A dominant color of an image, together with the fraction of the sampled pixels it covers.
   */
  type DominantColor = {
    /** The representative color. */
    color: RGBAColor
    /** Fraction of the sampled pixels this color covers, 0..1. */
    fraction: number
  }

  /**
   * UIImage instance for displaying or saving an Image.
   */
  class UIImage {
    private constructor()
    /**
     * The width of the image.
     */
    readonly width: number
    /**
     * The height of the image.
     */
    readonly height: number
    /**
     * The scale of the image.
     */
    readonly scale: number
    /**
     * The orientation of the image.
     */
    readonly imageOrientation: "up" | "down" | "left" | "right" | "upMirrored" | "downMirrored" | "leftMirrored" | "rightMirrored" | "unknown"
    /**
     * Whether the image is a SFSymbol image.
     */
    readonly isSymbolImage: boolean
    /**
     * The rendering mode of the image.
     */
    readonly renderingMode: "automatic" | "alwaysOriginal" | "alwaysTemplate" | "unknown"
    /**
     * The resizing mode of the image.
     */
    readonly resizingMode: "tile" | "stretch" | "unknown"
    /**
     * The cap insets of the image.
     */
    readonly capInsets: {
      top: number
      left: number
      bottom: number
      right: number
    }
    /**
     * Whether the image is flipped for right-to-left layout direction.
     */
    readonly flipsForRightToLeftLayoutDirection: boolean

    /**
     * Creates a thumbnail of the image with the specified size.
     * @param size The size of the thumbnail.
     * @param size.width The width of the thumbnail.
     * @param size.height The height of the thumbnail.
     * @returns A new UIImage instance representing the thumbnail, or null if the thumbnail cannot be created.
     */
    preparingThumbnail(size: Size): UIImage | null

    /**
     * Returns a new version of the image with the specified baseline offset. This is useful for aligning text to the bottom of an image.
     * @param fromBottom The baseline offset from the bottom of the image.
     * @returns A new UIImage instance with the specified baseline offset.
     */
    withBaselineOffset(fromBottom: number): UIImage

    /**
     * Flips the orientation of the image horizontally.
     * @returns A new UIImage instance with horizontally flipped orientation.
     */
    withHorizontallyFlippedOrientation(): UIImage

    /**
     * Returns a new version of the image with a tint color that uses the specified rendering mode.
     * @param color The tint color to apply to the image.
     * @param renderingMode The rendering mode to use when applying the tint color. The default value is "automatic".
     */
    withTintColor(color: Color, renderingMode?: "automatic" | "alwaysOriginal" | "alwaysTemplate"): UIImage | null

    /**
     * Returns a new version of the image with the specified rendering mode.
     */
    withRenderingMode(renderingMode: "automatic" | "alwaysOriginal" | "alwaysTemplate"): UIImage | null

    /**
     * Returns a new version of the image with the specified cap insets and resizing mode.
     * @param capInsets The cap insets to apply to the image.
     * @param resizingMode The resizing mode to use when applying the cap insets. The default value is "tile".
     */
    resizableImage(capInsets: {
      top: number
      left: number
      bottom: number
      right: number
    }, resizingMode?: "tile" | "stretch"): UIImage | null

    /**
     * Returns a new version of the image rendered in a circle with the specified radius and fitEntireImage flag.
     * @param radius The radius of the circle in points. If this parameter is not specified, the circle will use the shortest dimension of the image when fitEntireImage is false, or the longest dimension of the image when fitEntireImage is true.
     * @param fitEntireImage Whether to fit the entire image inside the circle. The default value is true.
     */
    renderedInCircle(radius?: number | null, fitEntireImage?: boolean): UIImage

    /**
     * Returns a new version of the image rendered in a rectangle with the specified size, source point, and source size.
     * @param size The size of the rectangle in points.
     * @param source The source point and source size of the image.
     * @param source.position The source point of the image.
     * @param source.size The source size of the image.
     * @returns A new version of the image rendered in a rectangle with the specified size, source point, and source size, or null if the rendering fails.
     */
    renderedIn(
      size: {
        width: number
        height: number
      },
      source?: {
        position?: {
          x: number
          y: number
        } | null
        size?: {
          width: number
          height: number
        } | null
      }
    ): UIImage | null

    /**
     * Returns a new version of the image with the specified symbol configuration.
     * @param config The symbol configuration to apply to the image. If this parameter is an array, all configurations in the array will be applied to the image.
     */
    applySymbolConfiguration(config: UIImageSymbolConfiguration | UIImageSymbolConfiguration[]): UIImage | null

    /**
     * Converts the image to JPEG data.
     * @param compressionQuality The compression quality of the JPEG image. The value should be between 0 and 1. The default value is 1.
     * @returns The JPEG data, or null if the conversion fails.
     */
    toJPEGData(compressionQuality?: number): Data | null
    /**
     * Converts the image to PNG data.
     * @returns The PNG data, or null if the conversion fails.
     */
    toPNGData(): Data | null
    /**
     * Converts the image to a JPEG base64 string.
     * @param compressionQuality The compression quality of the JPEG image. The value should be between 0 and 1. The default value is 1.
     * @returns The JPEG base64 string, or null if the conversion fails.
     */
    toJPEGBase64String(compressionQuality?: number): string | null
    /**
     * Converts the image to a PNG base64 string.
     * @returns The PNG base64 string, or null if the conversion fails.
     */
    toPNGBase64String(): string | null

    /**
     * Computes the average color of the entire image.
     * @returns The average color, or null if the image cannot be read.
     */
    averageColor(): RGBAColor | null
    /**
     * Extracts the most dominant colors of the image, sorted from most to least dominant.
     * The image is downsampled before analysis, so this stays fast even for large images.
     * @param count The maximum number of colors to return. Defaults to 5, clamped to 1–16.
     * @returns An array of colors, each with the fraction of the image it covers.
     */
    dominantColors(count?: number): DominantColor[]
    /**
     * Reads the color of a single pixel.
     * @param x The pixel x coordinate, in pixels (0 = left edge). Note: pixels = points × `scale`.
     * @param y The pixel y coordinate, in pixels (0 = top edge).
     * @returns The pixel color, or null if the coordinate is out of bounds.
     */
    pixelColor(x: number, y: number): RGBAColor | null
    /**
     * Reads the raw RGBA pixel buffer (8 bits per channel, straight alpha, row-major, top-left origin).
     * `width` and `height` are in pixels (points × `scale`), and `data` is `width × height × 4` bytes.
     * @returns The pixel buffer with its pixel dimensions, or null if the image cannot be read.
     */
    getPixelData(): { width: number; height: number; data: Data } | null

    /**
     * Returns a cropped copy of the image. The rect is in points (the same space as `width` /
     * `height`) and is clamped to the image bounds.
     * @param rect The crop rectangle in points.
     * @returns A cropped image, or null if the rect does not overlap the image.
     */
    croppedTo(rect: { x: number; y: number; width: number; height: number }): UIImage | null
    /**
     * Returns a copy of the image rotated clockwise. The canvas is expanded to fit the whole
     * rotated image.
     * @param degrees The clockwise rotation angle, in degrees.
     */
    rotated(degrees: number): UIImage
    /**
     * Returns a Gaussian-blurred copy of the image.
     * @param radius The blur radius. Larger values produce a stronger blur.
     * @returns A blurred image, or null if the effect cannot be applied.
     */
    blurred(radius: number): UIImage | null
    /**
     * Returns a grayscale (desaturated) copy of the image.
     * @returns A grayscale image, or null if the effect cannot be applied.
     */
    grayscale(): UIImage | null

    /**
     * Create a new UIImage instance from a Data instance.
     * @param data The Data instance to convert to UIImage.
     * @param scale The scale factor to apply to the image. The default value is 1.
     * @returns A new UIImage instance, or null if the Data instance cannot be converted to an image.
     */
    static fromData(data: Data, scale?: number): UIImage | null
    /**
     * Create a new UIImage instance from a file path.
     * @param filePath The file path to the image file.
     * @returns A new UIImage instance, or null if the file does not exist or cannot be read.
     */
    static fromFile(filePath: string): UIImage | null
    /**
     * Create a new UIImage instance from a base64 string.
     * @param base64String The base64 string to convert to UIImage.
     * @returns A new UIImage instance, or null if the base64 string is empty or cannot be converted to an image.
     */
    static fromBase64String(base64String: string): UIImage | null
    /**
     * Create a new UIImage instance from an SFSymbol.
     * @param name The name of the SFSymbol.
     * @returns A new UIImage instance, or null if the SFSymbol is not found.
     */
    static fromSFSymbol(name: string): UIImage | null
    /**
     * Create a new UIImage instance from a network URL.
     * @param url The URL to fetch the image from.
     * @returns A new UIImage instance, or null if the URL is invalid or cannot be fetched.
     * @throws An error if the URL is invalid or cannot be fetched.
     */
    static fromURL(url: string): Promise<UIImage | null>
  }

  /**
   * The encoded container format for `ImageIO.writeImage(...)`.
   */
  type ImageFormat = 'jpeg' | 'png' | 'heic' | 'tiff' | 'gif'

  /**
   * Container-level image metadata, as read from / written to an encoded image file.
   *
   * The well-known dictionaries (`exif` / `gps` / `tiff` / `iptc`) use Apple's CGImageProperties
   * key names (e.g. `gps.Latitude`, `exif.DateTimeOriginal`). Top-level scalars describe the
   * image itself. All fields are optional; only what the source provides is returned.
   */
  type ImageMetadata = {
    pixelWidth?: number
    pixelHeight?: number
    dpiWidth?: number
    dpiHeight?: number
    depth?: number
    colorModel?: string
    /** EXIF/TIFF orientation value (1–8). */
    orientation?: number
    hasAlpha?: boolean
    profileName?: string
    exif?: Record<string, any>
    gps?: Record<string, any>
    tiff?: Record<string, any>
    iptc?: Record<string, any>
    /**
     * Apple MakerNote dictionary. Keys are numeric strings; key `'17'` holds the
     * Live Photo asset identifier that pairs a still with its `.mov`.
     *
     * Only containers that support an EXIF MakerNote (jpeg / heic) can store this.
     * You rarely need to write it by hand — `LivePhoto.createFromVideo` fills it in for you.
     */
    makerApple?: Record<string, any>
  }

  /**
   * Options for `ImageIO.writeImage(...)`. Provide exactly one of `image` or `source`.
   */
  type ImageWriteOptions = {
    /**
     * Re-encode from a decoded `UIImage`. NOTE: a `UIImage` is a decoded bitmap, so the
     * original file's metadata is NOT preserved — only `metadata` you pass here is written.
     */
    image?: UIImage
    /**
     * Copy from an original encoded image (file path or `Data`), preserving its existing
     * metadata, then overlay the `metadata` you pass. Use this to e.g. tag a photo with GPS
     * while keeping its original EXIF.
     */
    source?: string | Data
    /** Destination file path. An existing file is overwritten. */
    to: string
    /** Output format. Required when writing from `image`; defaults to the source's format when using `source`. */
    format?: ImageFormat
    /** Lossy compression quality 0..1 (jpeg / heic only). */
    quality?: number
    /** Metadata to write. Merged on top of the source's metadata when using `source`. */
    metadata?: ImageMetadata
  }

  /**
   * Low-level image container I/O backed by iOS ImageIO (CGImageSource / CGImageDestination).
   *
   * Use this when you need to read EXIF/GPS/TIFF/IPTC metadata, or write formats / metadata
   * that `UIImage.toPNGData` / `toJPEGData` cannot (HEIC, TIFF, GIF, embedded metadata).
   */
  namespace ImageIO {
    /**
     * Reads container-level metadata from an image file path or `Data`.
     * Rejects if the source cannot be decoded as an image.
     */
    function readMetadata(source: string | Data): Promise<ImageMetadata>

    /**
     * Encodes and writes an image to a file, optionally with metadata.
     * See `ImageWriteOptions` for the `image` vs `source` distinction.
     */
    function writeImage(options: ImageWriteOptions): Promise<void>
  }

  /**
   * Read and set the clipboard
   *
   * If you want to quickly paste text from other apps, you can go to
   * **Settings > Scripting > Paste from Other Apps > Allow**
   * 
   * @deprecated
   * Use `Pasteboard` instead
   */
  namespace Clipboard {
    /**
     * Copy text to clipboard.
     * @param text Text content
     * @deprecated
     * Use `Pasteboard.setString` instead
     */
    function copyText(text: string): Promise<void>
    /**
     * Get text form clipboard.
     * @returns Text content string or null
     * @deprecated
     * Use `Pasteboard.getString` instead
     */
    function getText(): Promise<string | null>
  }

  /**
   * Read and set the Pasteboard
   *
   * If you want to quickly paste text from other apps, you can go to
   * **Settings > Scripting > Paste from Other Apps > Allow**
   */
  namespace Pasteboard {

    /**
     * A pasteboard item is a map of UTType to string, UIImage, or Data.
     * You should use the correct UTType for each value.
     */
    type Item = Record<UTType, string | UIImage | Data>

    /**
     * The callback function that is called when the pasteboard changes, the argument is an array of the added representation types
     */
    var onChanged: ((addedKeys: string[]) => void) | null | undefined
    /**
     * The callback function that is called when the pasteboard changes, the argument is an array of the removed representation types
     */
    var onRemoved: ((removedKeys: string[]) => void) | null | undefined

    /**
     * The number of times the pasteboard’s contents change.
     */
    const changeCount: Promise<number>

    /**
     * Check if the pasteboard contains text.
     */
    const hasStrings: Promise<boolean>
    /**
     * Check if the pasteboard contains images.
     */
    const hasImages: Promise<boolean>
    /**
     * Check if the pasteboard contains URLs.
     */
    const hasURLs: Promise<boolean>
    /**
     * Get the number of items in the pasteboard.
     */
    const numberOfItems: Promise<number>
    /**
     * The string value of the first pasteboard item.
     */
    function getString(): Promise<string | null>
    /**
     * Set the string value of the first pasteboard item.
     */
    function setString(string: string | null): Promise<void>
    /**
     * An array of strings in all pasteboard items.
     */
    function getStrings(): Promise<string[] | null>
    /**
     * Set the string values of all pasteboard items.
     */
    function setStrings(strings: string[] | null): Promise<void>
    /**
     * The URL string of the first pasteboard item.
     */
    function getURL(): Promise<string | null>
    /**
     * Set the URL string of the first pasteboard item.
     */
    function setURL(url: string | null): Promise<void>
    /**
     * An array of URL strings in all pasteboard items.
     */
    function getURLs(): Promise<string[] | null>
    /**
     * Set the URL strings of all pasteboard items.
     */
    function setURLs(urls: string[] | null): Promise<void>
    /**
     * The image of the first pasteboard item.
     */
    function getImage(): Promise<UIImage | null>
    /**
     * Set the image of the first pasteboard item.
     */
    function setImage(image: UIImage | null): Promise<void>
    /**
     * An array of images in all pasteboard items.
     */
    function getImages(): Promise<UIImage[] | null>
    /**
     * Set the images of all pasteboard items.
     */
    function setImages(images: UIImage[] | null): Promise<void>
    /**
     * Appends pasteboard items to the current contents of the pasteboard.
     */
    function addItems(items: Item[]): Promise<void>
    /**
     * Adds an array of items to a pasteboard, and sets privacy options for all the items on the pasteboard.
     * @param items An array of pasteboard items
     * @param options Optional privacy options
     * @param options.localOnly If true, the pasteboard items should not be available to other devices through the Handoff feature.
     * @param options.expirationDate A Date value that specifies the time and date that you want the system to remove the pasteboard items from the pasteboard.
     */
    function setItems(items: Item[], options?: {
      localOnly?: boolean
      expirationDate?: Date
    }): Promise<void>
    /**
     * Get all pasteboard items.
     */
    function getItems(): Promise<Item[] | null>
  }

  /**
   * Present a website either in-app or leaving the app and opening the system default browser.
   */
  namespace Safari {
    /**
     * Open a website in the system default browser.
     * @param url URL of website to present.
     */
    function openURL(url: string): Promise<boolean>
    /**
     * Present a website in-app using Safari browser.
     * @param url URL of website to present.
     * @param fullscreen Whether to present the website in fullscreen. Defaults to true.
     */
    function present(url: string, fullscreen?: boolean): Promise<void>
  }

  type LocalAuthBiometryType = "faceID" | 'touchID' | 'opticID' | 'none' | 'unknown'

  /**
   * This interface provides authentication with biometrics such as fingerprint or facial recognition.
   */
  namespace LocalAuth {
    /**
     * Check whether authentication can proceed for any policies.
     */
    const isAvailable: boolean
    /**
     * Check whether authentication can proceed for any biometry policies.
     */
    const isBiometricsAvailable: boolean
    /**
     * The type of biometric authentication supported by the device.
     */
    const biometryType: LocalAuthBiometryType
    /**
     * Authenticates the user with biometrics available on the device.
     * Returns true if the user successfully authenticated, false otherwise.
     *
     * @param reason The message to show to user while prompting them for authentication. This is typically along the lines of: `'Authenticate to access MyScript.'`. This must not be empty.
     * @param useBiometrics If specify true, will authenticate a user with biometry, otherwise authenticate a user in iOS with either biometrics or a passcode, in watchOS with a passcode, or in macOS with Touch ID, Apple Watch, or the user’s password. Defaults to true.
     */
    function authenticate(reason: string, useBiometrics?: boolean): Promise<boolean>
  }

  /**
   * Create previews of texts, images or files to use inside your script.
   */
  namespace QuickLook {
    /**
     * Displays a preview of a text string. `fullscreen` defaults to false. The promise will be resolved after the preview is dismissed.
     */
    function previewText(text: string, fullscreen?: boolean): Promise<void>
    /**
     * Displays a preview of an image. `fullscreen` defaults to false. The promise will be resolved after the preview is dismissed.
     */
    function previewImage(image: UIImage, fullscreen?: boolean): Promise<void>
    /**
     * Displays a preview of one or more files located at the given file URL strings. `fullscreen` defaults to false. The promise will be resolved after the preview is dismissed.
     */
    function previewURLs(urls: string[], fullscreen?: boolean): Promise<void>
  }

  /**
   * This interface provides some shortcut methods for displaying dialog boxes.
   */
  namespace Dialog {
    /**
     * Display an Alert UI.
     */
    function alert(message: string): Promise<void>
    function alert(options: {
      /** The message of the alert. */
      message: string
      /** The title of the alert. */
      title?: string
      /** Set the button label you want. */
      buttonLabel?: string
    }): Promise<void>
    /**
     * Display an Confirm modal, return a promise that will resolve a boolean value that indicate whether the user confirm or not.
     */
    function confirm(message: string): Promise<boolean>
    function confirm(options: {
      /**
       * The message of the confirm.
       */
      message: string
      /**
       * The title of the confirm.
       */
      title?: string
      /**
       * The label of the cancel button.
       */
      cancelLabel?: string
      /**
       * The label of the confirm button.
       */
      confirmLabel?: string
    }): Promise<boolean>
    /**
     * Display a Prompt UI. Returns string result or null.
     */
    function prompt(message: string): Promise<string | null>
    function prompt(options: {
      /** You need to provide a title to describe the purpose */
      title: string
      /** A supporting information */
      message?: string
      /** The default value for the `TextField` */
      defaultValue?: string
      /** Whether to use obscure text */
      obscureText?: boolean
      /** Whether the value of the `TextField` is selected */
      selectAll?: boolean
      /** The placeholder text for the `TextField` */
      placeholder?: string
      /** The cancel button label */
      cancelLabel?: string
      /** The confirm button label */
      confirmLabel?: string
      /** You can specify the type of keyboard to invoke */
      keyboardType?: KeyboardType
    }): Promise<string | null>
    /**
     * Display an action sheet with multiple content options. When the user clicks an item, the index of the item will be returned. If the user clicks Cancel, null will be returned.
     * @param options
     * @param options.title You can set a top title.
     * @param options.message You can set a tip message.
     * @param options.cancelButton You can control whether to show the cancel button, defaults to `true`.
     * @param options.actions The actions of the UI.
     * @returns When the user clicks an item, the index of the item will be returned. If the user clicks Cancel, null will be returned.
     *
     * @example
     * ```ts
     * const index = await Dialog.actionSheet({
     *   title: 'Do you want to delete this image?',
     *   actions: [{
     *     label: 'Delete',
     *     destructive: true,
     *   }]
     * })
     *
     * if (index == null) {
     *   // User canceled.
     * } else if (index === 0) {
     *   // User tap the `delete` action.
     * }
     * ```
     */
    function actionSheet(options: {
      title: string
      message?: string
      cancelButton?: boolean
      actions: {
        /**
         * The label of the sheet action.
         */
        label: string
        /**
         * Set whether it is a destructive action, which will be visually different from a normal action.
         */
        destructive?: boolean
      }[]
    }): Promise<number | null>
  }

  /**
   * The interface to store data in Keychain.
   */
  namespace Keychain {
    /**
     * Presents an authenticated sheet for choosing a string from a script's Keychain.
     * Tap a key to select it, then tap Confirm to return its current UTF-8 value.
     * Returns null when cancelled or dismissed; an empty string is a valid value.
     * title sets the navigation title; prompt displays instructions above the list.
     * Requires a foreground app presentation context. Unsupported contexts or concurrent
     * requests reject. Read or decoding errors are shown in the sheet for retry/cancel.
     * The picker lists script-scoped items, including skill and workspace scopes;
     * shared storage and internal application credentials are excluded.
     */
    function pick(options?: {
      title?: string
      prompt?: string
    }): Promise<string | null>

    /**
     * Encrypts and saves the `key` with the given `value`.
     *
     * If the key was already in the storage, its associated value is changed.
     */
    function set(key: string, value: string, options?: {
      /**
       * A key with a value that indicates when the keychain item is accessible.
       * Defaults to 'first_unlock_this_device', or 'first_unlock' when synchronizable is true.
       * ThisDeviceOnly values cannot be used with synchronizable items.
       */
      accessibility?: KeychainAccessibility
      /**
       * A key with a boolean value that indicates whether the item synchronizes through iCloud. Defaults to false.
       */
      synchronizable?: boolean
    }): boolean

    function setBool(key: string, value: boolean, options?: {
      /**
       * A key with a value that indicates when the keychain item is accessible.
       * Defaults to 'first_unlock_this_device', or 'first_unlock' when synchronizable is true.
       * ThisDeviceOnly values cannot be used with synchronizable items.
       */
      accessibility?: KeychainAccessibility
      /**
       * A key with a boolean value that indicates whether the item synchronizes through iCloud. Defaults to false.
       */
      synchronizable?: boolean
    }): boolean
    function setData(key: string, value: Data, options?: {
      /**
       * A key with a value that indicates when the keychain item is accessible.
       * Defaults to 'first_unlock_this_device', or 'first_unlock' when synchronizable is true.
       * ThisDeviceOnly values cannot be used with synchronizable items.
       */
      accessibility?: KeychainAccessibility
      /**
       * A key with a boolean value that indicates whether the item synchronizes through iCloud. Defaults to false.
       */
      synchronizable?: boolean
    }): boolean
    /**
     * Decrypts and returns the value for the given `key` or `null` if `key` is not in the storage.
     */
    function get(key: string, options?: {
      /**
       * A key with a boolean value that indicates whether the item synchronizes through iCloud. Defaults to false.
       */
      synchronizable?: boolean
    }): string | null
    function getBool(key: string, options?: {
      /**
       * A key with a boolean value that indicates whether the item synchronizes through iCloud. Defaults to false.
       */
      synchronizable?: boolean
    }): boolean | null
    function getData(key: string, options?: {
      /**
       * A key with a boolean value that indicates whether the item synchronizes through iCloud. Defaults to false.
       */
      synchronizable?: boolean
    }): Data | null
    /**
     * Deletes associated value for the given `key`.
     *
     * If the given `key` does not exist, nothing will happen.
     */
    function remove(key: string, options?: {
      /**
       * A key with a boolean value that indicates whether the item synchronizes through iCloud. Defaults to false.
       */
      synchronizable?: boolean
    }): boolean
    /**
     * Returns true if the storage contains the given `key`.
     */
    function contains(key: string, options?: {
      /**
       * A key with a boolean value that indicates whether the item synchronizes through iCloud. Defaults to false.
       */
      synchronizable?: boolean
    }): boolean
    function keys(options?: {
      /**
       * A key with a boolean value that indicates whether the item synchronizes through iCloud. Defaults to false.
       */
      synchronizable?: boolean
    }): string[]
    function clear(options?: {
      /**
       * A key with a boolean value that indicates whether the item synchronizes through iCloud. Defaults to false.
       */
      synchronizable?: boolean
    }): boolean
  }

  type KeychainOptions = {
    /**
     * A key with a value that indicates when the keychain item is accessible.
     * Defaults to 'first_unlock_this_device', or 'first_unlock' when synchronizable is true.
     * ThisDeviceOnly values cannot be used with synchronizable items.
     */
    accessibility?: KeychainAccessibility
    /**
     * A key with a boolean value that indicates whether the item synchronizes through iCloud.
     */
    synchronizable?: boolean
  }
  /**
  *  - `passcode`: The data in the keychain can only be accessed when the device is unlocked. Only available if a passcode is set on the device. Items with this attribute do not migrate to a new device.
  *  - `unlocked`: The data in the keychain item can be accessed only while the device is unlocked by the user.
  *  - `unlocked_this_device`: The data in the keychain item can be accessed only while the device is unlocked by the user. Items with this attribute do not migrate to a new device.
  *  - `first_unlock`: The data in the keychain item cannot be accessed after a restart until the device has been unlocked once by the user.
  *  - `first_unlock_this_device`: The data in the keychain item cannot be accessed after a restart until the device has been unlocked once by the user. Items with this attribute do not migrate to a new device.
  */
  type KeychainAccessibility = 'passcode' | 'unlocked' | 'unlocked_this_device' | 'first_unlock' | 'first_unlock_this_device'

  /**
   * Haptic feedback provides a tactile response, such as a tap, that draws attention and reinforces both actions and events.
   */
  namespace HapticFeedback {
    /**
     * Invoke a brief vibration.
     */
    function vibrate(): void
    /**
     * A collision between small, light user interface elements.
     */
    function lightImpact(): void
    /**
     * A collision between moderately sized user interface elements.
     */
    function mediumImpact(): void
    /**
     * A collision between large, heavy user interface elements.
     */
    function heavyImpact(): void
    /**
     * A collision between user interface elements that are soft, exhibiting a large amount of compression or elasticity.
     */
    function softImpact(): void
    /**
     * A collision between user interface elements that are rigid, exhibiting a small amount of compression or elasticity.
     */
    function rigidImpact(): void
    /**
     * Triggers selection feedback. This method tells the generator that the user has changed a selection. In response, the generator may play the appropriate haptics. Don’t use this feedback when the user makes or confirms a selection; use it only when the selection changes.
     */
    function selection(): void
    /**
     * A notification feedback type that indicates a task has completed successfully.
     */
    function notificationSuccess(): void
    /**
     * A notification feedback type that indicates a task has failed.
     */
    function notificationError(): void
    /**
     * A notification feedback type that indicates a task has produced a warning.
     */
    function notificationWarning(): void
  }

  type HapticEventType =
    | 'hapticTransient'
    | 'hapticContinuous'
    | 'audioContinuous'
    | 'audioCustom'

  type HapticEventParameterID =
    | 'hapticIntensity'
    | 'hapticSharpness'
    | 'attackTime'
    | 'decayTime'
    | 'releaseTime'
    | 'sustained'
    | 'audioVolume'
    | 'audioPitch'
    | 'audioPan'
    | 'audioBrightness'

  type HapticDynamicParameterID =
    | 'hapticIntensityControl'
    | 'hapticSharpnessControl'
    | 'hapticAttackTimeControl'
    | 'hapticDecayTimeControl'
    | 'hapticReleaseTimeControl'
    | 'audioVolumeControl'
    | 'audioPanControl'
    | 'audioBrightnessControl'
    | 'audioPitchControl'
    | 'audioAttackTimeControl'
    | 'audioDecayTimeControl'
    | 'audioReleaseTimeControl'

  type HapticEngineStoppedReason =
    | 'audioSessionInterrupt'
    | 'applicationSuspended'
    | 'idleTimeout'
    | 'notifyWhenFinished'
    | 'engineDestroyed'
    | 'gameControllerDisconnect'
    | 'systemError'
    | 'unknown'

  type HapticEngineFinishedAction = 'stopEngine' | 'leaveEngineRunning'

  class HapticEventParameter {
    constructor(parameterID: HapticEventParameterID, value: number)
    readonly parameterID: HapticEventParameterID
    value: number
  }

  class HapticDynamicParameter {
    constructor(parameterID: HapticDynamicParameterID, value: number, relativeTime: number)
    readonly parameterID: HapticDynamicParameterID
    value: number
    relativeTime: number
  }

  class HapticParameterCurveControlPoint {
    constructor(relativeTime: number, value: number)
    relativeTime: number
    value: number
  }

  class HapticParameterCurve {
    constructor(
      parameterID: HapticDynamicParameterID,
      controlPoints: HapticParameterCurveControlPoint[],
      relativeTime: number
    )
    readonly parameterID: HapticDynamicParameterID
    readonly controlPoints: HapticParameterCurveControlPoint[]
    relativeTime: number
  }

  class HapticEvent {
    constructor(
      eventType: HapticEventType,
      parameters: HapticEventParameter[],
      relativeTime: number,
      duration?: number
    )
    readonly type: HapticEventType
    readonly eventParameters: HapticEventParameter[]
    relativeTime: number
    duration: number
  }

  class HapticPattern {
    constructor(
      events: HapticEvent[],
      parametersOrCurves?: Array<HapticDynamicParameter | HapticParameterCurve>
    )
    readonly duration: number
    exportDictionary(): Record<string, any>
    static fromDictionary(dictionary: Record<string, any>): HapticPattern
    static fromFile(filePath: string): HapticPattern
    static fromData(data: Data): HapticPattern
  }

  class HapticPatternPlayer {
    isMuted: boolean
    start(atTime?: number): void
    stop(atTime?: number): void
    sendParameters(parameters: HapticDynamicParameter[], atTime?: number): void
    scheduleParameterCurve(parameterCurve: HapticParameterCurve, atTime?: number): void
    cancel(): void
  }

  class HapticAdvancedPatternPlayer extends HapticPatternPlayer {
    loopEnabled: boolean
    loopEnd: number
    playbackRate: number
    completionHandler?: (error: Error | null) => void
    pause(atTime?: number): void
    resume(atTime?: number): void
    seek(toOffset: number): void
  }

  class HapticEngine {
    constructor(audioSession?: typeof SharedAudioSession | null)
    static readonly supportsHaptics: boolean
    static readonly supportsAudio: boolean
    readonly currentTime: number
    readonly isRunning: boolean
    playsHapticsOnly: boolean
    playsAudioOnly: boolean
    isMutedForAudio: boolean
    isMutedForHaptics: boolean
    autoShutdownEnabled: boolean
    onStopped?: (reason: HapticEngineStoppedReason) => void
    onReset?: () => void
    start(): void
    startAsync(): Promise<void>
    stop(): Promise<void>
    notifyWhenPlayersFinished(handler: (error: Error | null) => HapticEngineFinishedAction): void
    makePlayer(pattern: HapticPattern): HapticPatternPlayer
    makeAdvancedPlayer(pattern: HapticPattern): HapticAdvancedPatternPlayer
    playPatternFromFile(filePath: string): void
    playPatternFromData(data: Data): void
    registerAudioResource(filePath: string, options?: {
      useVolumeEnvelope?: boolean
      loopEnabled?: boolean
    }): number
    unregisterAudioResource(resourceID: number): void
    dispose(): void
  }

  namespace Haptics {
    const supportsHaptics: boolean
    const supportsAudio: boolean
    function transient(intensity?: number, sharpness?: number): Promise<void>
    function continuous(duration: number, intensity?: number, sharpness?: number): Promise<void>
  }

  /**
   * The accuracy of a geographical coordinate.
   */
  type LocationAccuracy = "best" | "tenMeters" | "hundredMeters" | "kilometer" | "threeKilometers" | "bestForNavigation" | "reduced"
  type LocationInfo = {
    /**
     * The latitude in degrees.
     */
    latitude: number
    /**
     * The longitude in degrees.
     */
    longitude: number
    /**
     * Timestamp in milliseconds
     */
    timestamp: number
  }
  /**
   * A user-friendly description of a geographic coordinate, often containing the name of the place, its address, and other relevant information.
   */
  type LocationPlacemark = {
    location?: LocationInfo
    region?: string
    timeZone?: string
    name?: string
    /**
     * The street address associated with the placemark.
     */
    thoroughfare?: string
    /**
     * Additional street-level information for the placemark.
     */
    subThoroughfare?: string
    /**
     * The city associated with the placemark.
     */
    locality?: string
    /**
     * Additional city-level information for the placemark.
     */
    subLocality?: string
    /**
     * The state or province associated with the placemark.
     */
    administrativeArea?: string
    /**
     * Additional administrative area information for the placemark.
     */
    subAdministrativeArea?: string
    /**
     * The postal code associated with the placemark.
     */
    postalCode?: string
    /**
     * The abbreviated country or region name.
     */
    isoCountryCode?: string
    /**
     * The name of the country or region associated with the placemark.
     */
    country?: string
    /**
     * The name of the inland water body associated with the placemark.
     */
    inlandWater?: string
    /**
     * The name of the ocean associated with the placemark.
     */
    ocean?: string
    /**
     * The relevant areas of interest associated with the placemark.
     */
    areasOfInterest?: string[]
  }

  /**
   * Getting the current location of your device.
   */
  namespace Location {

    /**
     * A Heading object contains computed values for the device’s azimuth (orientation) relative to true or magnetic north. It also includes the raw data for the three-dimensional vector used to compute those values.
     */
    type Heading = {
      /**
       * The maximum deviation (measured in degrees) between the reported heading and the true geomagnetic heading.
       */
      headingAccuracy: number
      /**
       * The heading (measured in degrees) relative to true north.
       */
      trueHeading: number
      /**
       * The heading (measured in degrees) relative to magnetic north.
       */
      magneticHeading: number
      /**
       * The time at which this heading was determined.
       */
      timestamp: Date
      /**
       * The geomagnetic data (measured in microteslas) for the x-axis.
       */
      x: number
      /**
       * The geomagnetic data (measured in microteslas) for the y-axis.
       */
      y: number
      /**
       * The geomagnetic data (measured in microteslas) for the z-axis.
       */
      z: number
    }

    /**
     * The activity type that the location manager uses to optimize power consumption and accuracy.
     *
     * - `other`: General use, not related to a specific activity.
     * - `automotiveNavigation`: Vehicle navigation.
     * - `fitness`: Walking, running or cycling.
     * - `otherNavigation`: Other vehicular navigation that is not automotive.
     * - `airborne`: Airborne activities.
     */
    type ActivityType =
      | "other"
      | "automotiveNavigation"
      | "fitness"
      | "otherNavigation"
      | "airborne"

    /**
     * A Boolean value that indicates whether a widget is eligible to receive location updates.
     */
    const isAuthorizedForWidgetUpdates: boolean

    /**
     * The accuracy of the location data that your script wants to receive.
     */
    const accuracy: LocationAccuracy

    /**
     * A Boolean value indicating whether the app receives location updates while in the background.
     */
    const allowsBackgroundLocationUpdates: boolean

    /**
     * A Boolean value indicating whether the location manager pauses location updates automatically
     * when the location data is unlikely to change.
     */
    const pausesLocationUpdatesAutomatically: boolean

    /**
     * A Boolean value indicating whether the status bar background indicator is shown
     * when the app is using location services in the background with `authorizedAlways`.
     */
    const showsBackgroundLocationIndicator: boolean

    /**
     * The minimum distance (in meters) the device must move horizontally before an update event is
     * generated. `-1` means every movement is reported.
     */
    const distanceFilter: number

    /**
     * The minimum angular change (in degrees) required to trigger heading updates.
     * `-1` means every change is reported.
     */
    const headingFilter: number

    /**
     * The type of activity the location manager should expect.
     * iOS uses this hint to optimize power consumption and accuracy.
     */
    const activityType: ActivityType

    /**
     * Set the accuracy of the location data that your script wants to receive.
     */
    function setAccuracy(accuracy: LocationAccuracy): Promise<void>
    /**
     * Enable or disable receiving location updates while the app is in the background.
     */
    function setAllowsBackgroundLocationUpdates(value: boolean): void
    /**
     * Set whether the system automatically pauses location updates when location data is
     * unlikely to change.
     */
    function setPausesLocationUpdatesAutomatically(value: boolean): void
    /**
     * Set whether the status bar background indicator is shown when the app uses location
     * services in the background under `authorizedAlways`.
     */
    function setShowsBackgroundLocationIndicator(value: boolean): void
    /**
     * Set the minimum horizontal distance (in meters) between location updates.
     * Use `-1` to receive every movement.
     */
    function setDistanceFilter(meters: number): void
    /**
     * Set the minimum angular change (in degrees) required to trigger heading updates.
     * Use `-1` to receive every change.
     */
    function setHeadingFilter(degrees: number): void
    /**
     * Set the activity type hint used by iOS to optimize power consumption and accuracy.
     */
    function setActivityType(value: ActivityType): void
    /**
     * Requests the current location.
     * 
     * By default, if a cached location is available, it will be returned immediately.
     * If no cached location exists, a new location request will be made.
     * 
     * @param options.forceRequest If `true`, ignores any cached location and always requests a new location before returning. Default is `false`.
     * 
     * @returns A promise that resolves to the current location object.
     */
    function requestCurrent(options?: { forceRequest?: boolean }): Promise<LocationInfo | null>
    /**
     * Pick a location from the iOS built-in map.
     */
    function pickFromMap(): Promise<LocationInfo | null>
    /**
     * Submits a reverse-geocoding request for the specified location and locale.
     * @param options The options for the reverse geocoding request.
     * @param options.latitude The latitude in degrees.
     * @param options.longitude The longitude in degrees.
     * @param options.locale The preferred locale to use when returning the address information.
     * @returns A promise that resolves to an array of `LocationPlacemark` objects, or rejects with an error if the request fails.
     */
    function reverseGeocode(options: {
      latitude: number
      longitude: number
      locale?: string
    }): Promise<LocationPlacemark[] | null>

    /**
     * Submits a forward-geocoding request for the specified address and locale.
     * @param options The options for the forward geocoding request.
     * @param options.address The address to geocode.
     * @param options.locale The preferred locale to use when returning the address information.
     * @returns A promise that resolves to an array of `LocationPlacemark` objects, or rejects with an error if the request fails.
     */
    function geocodeAddress(options: {
      address: string
      locale?: string
    }): Promise<LocationPlacemark[] | null>


    /**
     * The authorization mode currently granted to the app at the time the streaming API resolved.
     *
     * - `"always"`: the app may receive updates while in the background.
     * - `"whenInUse"`: the app may only receive updates while in the foreground.
     */
    type AuthorizationMode = "always" | "whenInUse"

    /**
     * The result returned by `startUpdatingHeading` / `startUpdatingLocation` when they
     * resolve successfully.
     */
    type StartUpdatingResult = {
      /**
       * The authorization mode actually granted by the system.
       *
       * If you passed `requestAlwaysAuthorization: true` but the resolved `mode` is
       * `"whenInUse"`, iOS did not (or could not) prompt for "Always" upgrade — typically
       * because the user has already declined the upgrade once, and the system permits
       * only a single programmatic upgrade attempt. Direct the user to **Settings →
       * Privacy & Security → Location Services → Scripting → Always** to grant it manually.
       */
      mode: AuthorizationMode
    }

    /**
     * Requests the most recently reported heading. The value of this property is null if heading updates have never been initiated.
     */
    function requestHeading(): Promise<Heading | null>
    /**
     * Starts updating the heading.
     *
     * @param options.requestAlwaysAuthorization When `true`, requests "Always" authorization
     * instead of the default "When In Use".
     * @returns Resolves with the authorization mode actually granted. Inspect `mode` to
     * detect the case where you requested "Always" but the system kept "When In Use".
     */
    function startUpdatingHeading(options?: {
      requestAlwaysAuthorization?: boolean
    }): Promise<StartUpdatingResult>
    /**
     * Stops updating the heading.
     */
    function stopUpdatingHeading(): void
    /**
     * Add a listener to be notified when the heading changes.
     * @param listener The listener is called when the heading changes.
     */
    function addHeadingListener(listener: (heading: Heading) => void): void
    /**
     * Remove a heading listener, if you do not specify a listener, all heading listeners will be removed.
     * @param listener The listener is called when the heading changes.
     */
    function removeHeadingListener(listener?: (heading: Heading) => void): void

    /**
     * Starts continuous location updates. Subsequent updates are delivered to listeners
     * registered via `addLocationListener`.
     *
     * @param options.requestAlwaysAuthorization When `true`, requests "Always" authorization,
     * which is required if you intend to keep receiving updates while the app is backgrounded.
     * @returns Resolves with the authorization mode actually granted. Inspect `mode` to
     * detect the case where you requested "Always" but the system kept "When In Use".
     */
    function startUpdatingLocation(options?: {
      requestAlwaysAuthorization?: boolean
    }): Promise<StartUpdatingResult>
    /**
     * Stops continuous location updates and releases related system resources.
     * This does not affect one-shot calls such as `requestCurrent`.
     */
    function stopUpdatingLocation(): void
    /**
     * Add a listener to be notified when a new location is reported.
     * @param listener The listener is called when a new location is reported.
     */
    function addLocationListener(listener: (location: LocationInfo) => void): void
    /**
     * Remove a location listener. If no listener is provided, all location listeners are
     * removed and continuous updates stop.
     * @param listener The listener previously registered via `addLocationListener`.
     */
    function removeLocationListener(listener?: (location: LocationInfo) => void): void
  }

  /**
   * SwiftUI MapKit `MapCamera`. An eye-style camera positioned a given
   * `distance` (meters) from a center coordinate, with optional `heading` and
   * `pitch`. Construct via `MapCamera.make({...})`. Pass to
   * `MapCameraPosition.camera(...)` to frame the map.
   */
  class MapCamera {
    private constructor()
    /** The point the camera is looking at. */
    readonly centerCoordinate: MapCoordinate
    /** Distance from `centerCoordinate` to the camera, in meters. */
    readonly distance: number
    /** Compass heading of the camera in degrees clockwise from north. */
    readonly heading: number
    /** Pitch (tilt) of the camera in degrees. 0 = top-down, 60 = tilted. */
    readonly pitch: number

    /**
     * Construct a `MapCamera`. `heading` and `pitch` default to `0`.
     */
    static make(opts: {
      centerCoordinate: MapCoordinate
      distance: number
      heading?: number
      pitch?: number
    }): MapCamera
  }

  /**
   * SwiftUI MapKit `MapCameraPosition`. Describes how the map frames its
   * content — by region, rect, eye-style camera, focused on a single map
   * item, tracking the user's location, or letting the system pick
   * automatically.
   *
   * Construct via the static factory methods on the `MapCameraPosition`
   * namespace. Treat instances as opaque values — pass them around to
   * `<Map cameraPosition={...} />` / `<Map initialCameraPosition={...} />`
   * or store them in an `Observable<MapCameraPosition>`. The readonly
   * accessors below let you inspect what's currently being framed.
   *
   * Example:
   * ```ts
   * const pos = useObservable<MapCameraPosition>(
   *   MapCameraPosition.region({
   *     center: { latitude: 31.23, longitude: 121.47 },
   *     span:   { latitudeDelta: 0.05, longitudeDelta: 0.05 },
   *   })
   * )
   *
   * // Re-frame:
   * pos.setValue(MapCameraPosition.camera(
   *   MapCamera.make({
   *     centerCoordinate: { latitude: 31.24, longitude: 121.50 },
   *     distance: 1500,
   *     pitch: 45,
   *   })
   * ))
   * ```
   */
  class MapCameraPosition {
    private constructor()
    /** The region being framed, if any. `null` for other forms. */
    readonly region: MapRegion | null
    /**
     * The rect being framed, if any. Reported in `{ center, size }` form
     * (size in meters), matching the input shape of `MapCameraPosition.rect`.
     * `null` for other forms.
     */
    readonly rect: {
      center: MapCoordinate
      size: { width: number; height: number }
    } | null
    /** The eye-style camera being used, if any. `null` for other forms. */
    readonly camera: MapCamera | null
    /** The map item being framed, if any. `null` for other forms. */
    readonly item: { coordinate: MapCoordinate; name?: string } | null
    /** The fallback used when `.userLocation` cannot resolve. */
    readonly fallbackPosition: MapCameraPosition | null
    /**
     * Whether automatic pitch is allowed — only meaningful when framing a
     * map item via `MapCameraPosition.item(item, { allowsAutomaticPitch })`.
     */
    readonly allowsAutomaticPitch: boolean
    /**
     * `true` if this position came from a user gesture (pan / zoom / rotate),
     * rather than from a programmatic update.
     */
    readonly positionedByUser: boolean

    /** Frame the given coordinate region. */
    static region(region: MapRegion): MapCameraPosition
    /**
     * Frame the given map rect, expressed as a center coordinate plus a
     * metric size (width/height in meters).
     */
    static rect(rect: {
      center: MapCoordinate
      size: { width: number; height: number }
    }): MapCameraPosition
    /**
     * Use the given eye-style camera. Accepts either a `MapCamera` instance
     * or the same options dict used by `MapCamera.make`.
     */
    static camera(
      camera: MapCamera | {
        centerCoordinate: MapCoordinate
        distance: number
        heading?: number
        pitch?: number
      }
    ): MapCameraPosition
    /**
     * Frame the given map item (a coordinate plus an optional name). Pass
     * `{ allowsAutomaticPitch: true }` to let MapKit pick a 3D pitch
     * automatically when appropriate.
     */
    static item(
      item: { coordinate: MapCoordinate; name?: string },
      options?: { allowsAutomaticPitch?: boolean }
    ): MapCameraPosition
    /**
     * Track the user's current location. If location is not authorized /
     * resolvable, MapKit falls back to `options.fallback` (default `.automatic`).
     */
    static userLocation(options?: { fallback?: MapCameraPosition }): MapCameraPosition
    /** Let the framework choose an appropriate camera based on content. */
    static automatic(): MapCameraPosition
  }

  /**
   * SwiftUI MapKit `MapCameraBounds`. Constrains how the user can pan and
   * zoom an interactive map — either by clamping the center to a region
   * (`centerCoordinateBounds`) or by limiting the camera-to-center distance
   * (`minimumDistance` / `maximumDistance`, in meters). Pass to
   * `<Map cameraBounds={...}>` to apply.
   *
   * Treat instances as opaque — construct via the static factories.
   *
   * Example:
   * ```ts
   * // Lock the center inside Shanghai's downtown bounds, and limit zoom
   * // (the camera cannot pull farther than 8 km or push closer than 200 m).
   * const bounds = MapCameraBounds.centerCoordinateBounds(
   *   {
   *     center: { latitude: 31.2304, longitude: 121.4737 },
   *     span:   { latitudeDelta: 0.1, longitudeDelta: 0.1 },
   *   },
   *   { minimumDistance: 200, maximumDistance: 8000 }
   * )
   *
   * return <Map cameraPosition={cam} cameraBounds={bounds}>...</Map>
   * ```
   */
  class MapCameraBounds {
    private constructor()

    /**
     * Constrain the camera so its center stays inside the given region.
     * Optionally also restrict the zoom range with `minimumDistance` /
     * `maximumDistance` (meters from camera to center).
     */
    static centerCoordinateBounds(
      region: MapRegion,
      options?: {
        minimumDistance?: number
        maximumDistance?: number
      }
    ): MapCameraBounds

    /**
     * Restrict only the zoom range (camera-to-center distance, in meters);
     * the camera center is free to move anywhere on the map.
     */
    static distance(options: {
      minimumDistance?: number
      maximumDistance?: number
    }): MapCameraBounds
  }

  /**
   * Search the on-device map database for points of interest and addresses. Pure query
   * APIs — no system permissions required. Coordinates come back as `MapCoordinate`,
   * suitable for direct use with `<Marker>` / `<Map>` from the views layer.
   *
   * Companion namespace: `MapUtils` for distance / bearing / region geometry helpers.
   * Forward / reverse geocoding lives on the existing `Location` namespace
   * (`Location.geocodeAddress`, `Location.reverseGeocode`).
   */
  /**
   * A single place / point-of-interest. Opaque wrapper around Apple's `MKMapItem`.
   * Returned by `MapSearch.locate` / `MapSearchCompleter.resolve` and carried on
   * `MapDirections.DirectionsResponse` / `ETAResponse`. Plug `item.coordinate`
   * directly into `<Marker>` / `<Map>`.
   *
   * **Not a plain object.** `JSON.stringify(item)` and `Object.keys(item)` will
   * not return the field dictionary — read fields by name (`item.name`,
   * `item.coordinate`, etc.). Spread the fields manually if a serializable
   * snapshot is needed.
   */
  class MapItem {
    private constructor()

    readonly coordinate: MapCoordinate
    /** Display name of the place (e.g. "Apple Park Visitor Center"). */
    readonly name: string | null
    /** Single-line address formatted from the placemark components. */
    readonly formattedAddress: string | null
    readonly placemark: LocationPlacemark
    readonly phoneNumber: string | null
    readonly url: string | null
    /**
     * Normalized POI category such as `"restaurant"` / `"cafe"`. May be a category
     * outside the documented set of `MapPointOfInterestCategory` values — MapKit
     * occasionally returns categories beyond the documented enumeration.
     */
    readonly pointOfInterestCategory: string | null
    /** IANA timezone identifier, e.g. `"Asia/Shanghai"`. */
    readonly timeZone: string | null
    /**
     * True when the item represents the device's current location (returned only
     * by APIs that supply such an item — typical search / directions results are
     * `false`).
     */
    readonly isCurrentLocation: boolean

    /**
     * Open this item in the Apple Maps app. The current app moves to the
     * background. Resolves with the boolean returned by the system — `true` when
     * the launch request was accepted, `false` if the system refused (rare).
     */
    openInMaps(options?: MapItemOpenOptions): Promise<boolean>

    /**
     * Great-circle distance from this item to another coordinate or `MapItem`,
     * in meters. Equivalent to `MapUtils.distance(this.coordinate, to)` when `to`
     * is a coordinate, or `MapUtils.distance(this.coordinate, to.coordinate)`
     * when `to` is a `MapItem`.
     */
    distance(to: MapCoordinate | MapItem): number

    /**
     * Initial bearing from this item to another coordinate or `MapItem`, in
     * degrees normalized to `[0, 360)`. `0` = north, `90` = east, etc.
     */
    bearing(to: MapCoordinate | MapItem): number

    /**
     * Placeholder `MapItem` representing the device's current location. The
     * Apple Maps app interprets this specially when handed off via
     * `openInMaps()` — no permission required, the coordinate is not read
     * locally. Returned items have `isCurrentLocation === true`.
     *
     * @example
     * await MapItem.forCurrentLocation().openInMaps({ directionsMode: "walking" })
     */
    static forCurrentLocation(): MapItem
  }

  type MapItemOpenOptions = {
    /**
     * Show directions on the opened map. `"default"` lets Apple Maps pick the
     * mode based on the user's preferences.
     */
    directionsMode?: "driving" | "walking" | "transit" | "default"
    /** Show live traffic overlay on the opened map. */
    showsTraffic?: boolean
    /** Map type to apply. */
    mapType?: "standard" | "satellite" | "hybrid"
  }

  namespace MapSearch {
    /**
     * Categories of search results returned by `locate`. `physicalFeature` is
     * iOS 18+ — silently ignored on older systems.
     */
    type MapItemResultType = "pointOfInterest" | "address" | "physicalFeature"

    type LocateOptions = {
      /** Search keyword. Required and non-empty. */
      query: string
      /**
       * Restrict the search to a region. Without it MapKit uses a default area
       * based on the device's last-known coarse location.
       */
      region?: MapRegion
      /** Filter by result categories. Defaults to `["pointOfInterest", "address"]`. */
      resultTypes?: MapItemResultType[]
      /**
       * Filter by point-of-interest categories. Shares the same union as the
       * `<Map mapStyle={{ pointsOfInterest }}>` filter, so you can pass the same
       * spec to both surfaces.
       */
      pointOfInterestFilter?: MapPointsOfInterestSpec
    }

    /**
     * One autocomplete suggestion produced by a `MapSearchCompleter`. Pass the
     * whole object back to `completer.resolve(...)` to look up the underlying
     * `MapItem[]`.
     *
     * `id` is an opaque token managed by the completer. It is only valid until
     * the completer issues its next batch of suggestions; tapping a stale
     * suggestion will reject with `"unknown completion id"`.
     */
    type MapSearchCompletion = {
      title: string
      subtitle: string
      id: string
    }

    type CompleterOptions = {
      region?: MapRegion
      /**
       * Filter by result categories. Note: `physicalFeature` is not valid here
       * (it is only meaningful for `locate`); `query` is supported as well.
       */
      resultTypes?: (MapItemResultType | "query")[]
    }

    /**
     * Stateful autocomplete completer. One instance per input field — sharing
     * a completer between unrelated text fields will cross-contaminate results
     * because the underlying `queryFragment` is single-valued.
     *
     * Always call `dispose()` when the input is removed.
     */
    interface MapSearchCompleter {
      /** Update the search fragment. Triggers a delegate-driven update. */
      setQuery(query: string): void
      /** Update the search region. */
      setRegion(region: MapRegion): void
      /** Subscribe to autocomplete results. Each update replaces the previous batch. */
      addListener(listener: (completions: MapSearchCompletion[]) => void): void
      /** Remove a single listener, or all listeners when called without arguments. */
      removeListener(listener?: (completions: MapSearchCompletion[]) => void): void
      /** Resolve a suggestion (typically the one the user tapped) to full `MapItem[]`. */
      resolve(completion: MapSearchCompletion): Promise<MapItem[]>
      /** Stop the underlying completer and release listeners. Idempotent. */
      dispose(): void
    }

    /**
     * Run a one-shot keyword search.
     *
     * High-frequency input (e.g. typing in a search bar) should use
     * `createCompleter` instead — repeated `locate` calls do not deduplicate
     * stale responses.
     */
    function locate(options: LocateOptions): Promise<MapItem[]>

    /**
     * Create a stateful autocomplete completer bound to one input field.
     * Returns immediately; suggestions arrive asynchronously via the registered
     * listeners after every `setQuery` change.
     */
    function createCompleter(options?: CompleterOptions): MapSearchCompleter
  }

  /**
   * Geometry helpers for the `MapKit` types from the views layer (`MapCoordinate`,
   * `MapRegion`). All functions are pure and synchronous — safe to call during
   * render or in tight loops.
   */
  namespace MapUtils {
    /**
     * Great-circle distance between two coordinates, in meters. Computed via the
     * Haversine formula using mean Earth radius (6 371 008.8 m).
     */
    function distance(a: MapCoordinate, b: MapCoordinate): number

    /**
     * Initial bearing (forward azimuth) from `a` to `b`, in degrees normalized
     * to `[0, 360)`. `0` = north, `90` = east, `180` = south, `270` = west.
     */
    function bearing(a: MapCoordinate, b: MapCoordinate): number

    /**
     * Whether `coordinate` lies inside `region`. Does not handle regions that
     * straddle the antimeridian (±180° longitude).
     */
    function regionContains(region: MapRegion, coordinate: MapCoordinate): boolean

    /**
     * Smallest `MapRegion` enclosing all `coordinates`. Returns `null` for an
     * empty array.
     *
     * @param paddingFactor Fraction to expand the bounding span outward,
     * default `0.1` (10%). Pass `0` for a tight fit.
     */
    function regionFromCoordinates(
      coordinates: MapCoordinate[],
      paddingFactor?: number
    ): MapRegion | null

    type FormatDistanceOptions = {
      /**
       * Unit system. `"default"` (default) follows the device locale. `"metric"`
       * forces km/m; `"imperial"` forces miles/feet.
       */
      units?: "metric" | "imperial" | "default"
      /**
       * Visual style of the unit suffix:
       * - `"default"` — locale default (e.g. `"5 km"`)
       * - `"abbreviated"` — short form (e.g. `"5 km"`)
       * - `"full"` — long form (e.g. `"5 kilometers"`)
       */
      unitStyle?: "abbreviated" | "default" | "full"
    }

    /**
     * Format a distance in meters into a localized human-readable string using
     * `MKDistanceFormatter`. Negative values clamp to 0.
     *
     * Output is locale-aware; do not assert on exact strings.
     *
     * @example
     * MapUtils.formatDistance(1230)                            // "1.2 km"
     * MapUtils.formatDistance(1230, { units: "imperial" })     // "0.8 mi"
     * MapUtils.formatDistance(1230, { unitStyle: "full" })     // "1.2 kilometers"
     */
    function formatDistance(meters: number, options?: FormatDistanceOptions): string

    type FormatDurationOptions = {
      /**
       * Visual style. Defaults to `"abbreviated"` (e.g. `"1h 23m"`).
       *
       * - `"positional"` — `"1:23"`
       * - `"abbreviated"` — `"1h 23m"`
       * - `"short"` — `"1 hr, 23 min"`
       * - `"full"` — `"1 hour, 23 minutes"`
       * - `"brief"` — `"1hr 23min"`
       * - `"spellOut"` — `"one hour, twenty-three minutes"`
       */
      unitsStyle?: "positional" | "abbreviated" | "short" | "full" | "brief" | "spellOut"
      /**
       * Which units the formatter is allowed to emit. Defaults to
       * `["day", "hour", "minute"]`. Add `"second"` for sub-minute precision.
       */
      allowedUnits?: ("day" | "hour" | "minute" | "second")[]
      /**
       * Limit how many unit segments appear. e.g. `1` collapses `3661s` to
       * just `"1 hr"` instead of `"1 hr, 1 min, 1 sec"`.
       */
      maximumUnitCount?: number
    }

    /**
     * Format a duration in seconds using `DateComponentsFormatter`. Negative
     * values return an empty string. Output is locale-aware.
     *
     * @example
     * MapUtils.formatDuration(3725)                              // "1h 2m"
     * MapUtils.formatDuration(3725, { unitsStyle: "full" })       // "1 hour, 2 minutes"
     * MapUtils.formatDuration(3725, { unitsStyle: "positional" }) // "1:02:05"
     */
    function formatDuration(seconds: number, options?: FormatDurationOptions): string
  }

  /**
   * Plan a route between two endpoints. Returns ready-to-render polyline coordinates
   * suitable for `<MapPolyline coordinates={route.coordinates}>` and turn-by-turn
   * steps for in-app directions UI.
   *
   * Companion namespace: `MapSearch` (look up endpoints), `MapUtils` (geometry helpers).
   *
   * No system permissions required. The result data comes from Apple's directions
   * servers and arrives as plain objects — no opaque references to dispose.
   *
   * Transit (`transportType: "transit"`) is supported in a limited set of regions.
   * Apple's iOS Maps app traditionally falls back to launching the Maps UI for
   * transit; this API does not — unsupported transit queries reject with
   * `directionsNotFound`. For broad coverage prefer `"automobile"` or `"walking"`.
   */
  namespace MapDirections {
    type TransportType = "automobile" | "walking" | "transit" | "any"

    /**
     * Preference for tolls or highways. `"any"` (default) lets MapKit decide,
     * `"avoid"` asks it to route around them when possible.
     */
    type RoutePreference = "any" | "avoid"

    /**
     * Source or destination of a route. Accepts either:
     * - A bare `MapCoordinate` (wrapped internally in an unnamed map item).
     * - An object carrying `coordinate` + optional `name` (typically a value picked
     *   from a `MapItem` — pass `{ coordinate, name }`).
     */
    type DirectionsEndpoint =
      | MapCoordinate
      | { coordinate: MapCoordinate; name?: string }

    type DirectionsOptions = {
      source: DirectionsEndpoint
      destination: DirectionsEndpoint
      /** Default `"automobile"`. */
      transportType?: TransportType
      /**
       * Request up to 3 alternate routes (driving + highway routes only typically
       * return multiple). Default `false`.
       */
      requestsAlternateRoutes?: boolean
      /**
       * Plan a route departing at this time. Mutually exclusive with `arrivalDate`;
       * if both are supplied, `departureDate` wins.
       */
      departureDate?: Date
      /** Plan a route arriving by this time. */
      arrivalDate?: Date
      /** Toll preference. Default `"any"`. */
      tollPreference?: RoutePreference
      /** Highway preference. Default `"any"`. */
      highwayPreference?: RoutePreference
    }

    type DirectionsRouteStep = {
      /** Turn-by-turn instructions, e.g. `"Turn right onto Main St."`. */
      instructions: string
      /** Optional advisory ("HOV lane", "Toll road", etc.). */
      notice?: string
      /** Step distance in meters. */
      distance: number
      /** Polyline coordinates for this step. */
      coordinates: MapCoordinate[]
      transportType: TransportType
    }

    type DirectionsRoute = {
      name: string
      /** Total route distance in meters. */
      distance: number
      /** Expected travel time in seconds. */
      expectedTravelTime: number
      transportType: TransportType
      /**
       * Ready-to-render polyline coordinates. Feed straight into
       * `<MapPolyline coordinates={...}>` — no extra conversion needed.
       */
      coordinates: MapCoordinate[]
      steps: DirectionsRouteStep[]
      hasTolls: boolean
      hasHighways: boolean
      advisoryNotices: string[]
    }

    type DirectionsResponse = {
      source: MapItem
      destination: MapItem
      /** At least 1 route. `requestsAlternateRoutes: true` may include up to 3. */
      routes: DirectionsRoute[]
    }

    type ETAResponse = {
      source: MapItem
      destination: MapItem
      /** Expected travel time in seconds. */
      expectedTravelTime: number
      /** Total route distance in meters. */
      distance: number
      expectedArrivalDate: Date
      expectedDepartureDate: Date
      transportType: TransportType
    }

    /**
     * Calculate one or more routes between `source` and `destination`. Each
     * `DirectionsRoute` carries a ready-to-render `coordinates` polyline plus
     * turn-by-turn `steps`.
     */
    function calculate(options: DirectionsOptions): Promise<DirectionsResponse>

    /**
     * Compute the expected travel time / distance / arrival window without
     * downloading the full route geometry. Cheaper and faster than `calculate`
     * for ETA-only UI.
     */
    function calculateETA(options: DirectionsOptions): Promise<ETAResponse>
  }

  /**
   * Render a static map image offscreen via MapKit's snapshotter. Useful when
   * you need a map picture without a live `<Map>` view — widget previews,
   * share-sheet thumbnails, exported reports, and so on.
   *
   * Returns a `MapSnapshot` opaque handle exposing `pngBase64`, `size`, and
   * `pointForCoordinate(...)`. Feed the base64 string into an `<Image>` view
   * via `data:image/png;base64,${snap.pngBase64}`.
   */
  namespace MapSnapshotter {
    /**
     * A geographic overlay drawn on top of the snapshot image. Feed a
     * `MapDirections` route straight in as a polyline:
     * `{ type: "polyline", coordinates: route.coordinates }`.
     */
    type SnapshotOverlay =
      | {
          type: "polyline"
          /** Ordered points of the line (needs at least 2). */
          coordinates: MapCoordinate[]
          /** Line color. Defaults to the system blue. */
          strokeColor?: Color
          /** Line width in points. Defaults to `4`. */
          lineWidth?: number
        }
      | {
          type: "polygon"
          /** Ordered vertices; automatically closed (needs at least 3). */
          coordinates: MapCoordinate[]
          /** Outline color. Defaults to the system blue. */
          strokeColor?: Color
          /** Fill color. Defaults to a translucent version of the stroke. */
          fillColor?: Color
          /** Outline width in points. Defaults to `2`. */
          lineWidth?: number
        }
      | {
          type: "circle"
          /** Center of the circle. */
          center: MapCoordinate
          /** Radius in meters. */
          radius: number
          /** Outline color. Defaults to the system blue. */
          strokeColor?: Color
          /** Fill color. Defaults to a translucent version of the stroke. */
          fillColor?: Color
          /** Outline width in points. Defaults to `2`. */
          lineWidth?: number
        }

    /** A pin marker drawn on top of the snapshot image. */
    type SnapshotAnnotation = {
      /** Where the marker's tip points. */
      coordinate: MapCoordinate
      /** Marker color. Defaults to the system red. */
      tintColor?: Color
      /**
       * Optional badge inside the marker head — an SF Symbol name
       * (e.g. `"star.fill"`) if one exists, otherwise up to two characters
       * of plain text. Omit for a plain dot.
       */
      glyph?: string
      /** Optional caption drawn above the marker. */
      title?: string
    }

    type Options = {
      /**
       * Region to capture. Mutually exclusive with `camera`. When neither is
       * given but `overlays`/`annotations` are, the region is computed
       * automatically to fit all of them.
       */
      region?: MapRegion
      /** Eye-style camera framing. Mutually exclusive with `region`; wins when both are provided. */
      camera?: MapCamera
      /** Output size in points. Both dimensions must be > 0. */
      size: { width: number; height: number }
      /**
       * Pixel scale factor. `1` = points = pixels, `2` = retina, `3` = super-retina.
       * Defaults to the device's main screen scale.
       */
      scale?: number
      /**
       * Map style. Same shape as `<Map mapStyle>` from Phase 1.
       * Defaults to `{ style: "standard" }`.
       */
      mapStyle?: MapStyleSpec
      /** `"light"` (default) or `"dark"`. Adjusts the rendered map's color tinting. */
      appearance?: "light" | "dark"
      /**
       * Geographic overlays (routes, areas, circles) composited onto the
       * snapshot. Drawn in array order, beneath the annotations.
       */
      overlays?: SnapshotOverlay[]
      /** Pin markers composited on top of the snapshot and overlays. */
      annotations?: SnapshotAnnotation[]
    }

    function take(options: Options): Promise<MapSnapshot>
  }

  /**
   * Opaque handle to a rendered map snapshot. Instances come from
   * `MapSnapshotter.take(...)` — there is no public constructor.
   */
  class MapSnapshot {
    private constructor()
    /** Snapshot dimensions in points (matches `options.size`). */
    readonly size: { width: number; height: number }
    /**
     * Rendered map as a `UIImage`. Drop into `<Image image={snap.image}>`
     * for display, or use the rich `UIImage` API
     * (`toPNGBase64String()` / `toPNGData()` / `preparingThumbnail(size)` / ...)
     * for further processing.
     */
    readonly image: UIImage
    /**
     * Convert a geographic coordinate to a point inside the snapshot
     * (in points, matching `size`). Values can fall outside the snapshot
     * bounds — callers should bounds-check if they need to gate overlay
     * rendering.
     */
    point(coordinate: MapCoordinate): { x: number; y: number }
  }

  /**
   * Query MapKit for the LookAround (street-level) scene available at a
   * coordinate. Resolves to `null` when the location has no imagery — most
   * non-urban and unsupported regions.
   *
   * Combine with `<LookAroundPreview scene={...} />` from the views layer to
   * render the scene interactively.
   */
  namespace MapLookAround {
    function request(coordinate: MapCoordinate): Promise<MapLookAroundScene | null>
  }

  /**
   * Optional badge position inside `<LookAroundPreview>`. Mirrors Apple's
   * `MKLookAroundBadgePosition` (three cases only — no `bottomLeading`).
   * Default `"topLeading"`.
   */
  type MapLookAroundBadgePosition =
    | "topLeading" | "topTrailing" | "bottomTrailing"

  /**
   * Opaque LookAround scene reference. Backed by an Apple `MKLookAroundScene`
   * — instances come from `MapLookAround.request(...)`; there's no public
   * constructor. Passes through to the `<LookAroundPreview>` view directly.
   */
  class MapLookAroundScene {
    private constructor()
    /** Anchor coordinate the scene was requested at. */
    readonly coordinate: MapCoordinate
  }

  /**
   * The result of calling the POSIX `stat()` function on a file system object.
   */
  type FileStat = {
    creationDate: number
    /**
     * The time of the last change to the data of the file system object.
     */
    modificationDate: number
    /**
     * The type of the underlying file system object.
     *  - `"file"`
     *  - `"directory"`
     *  - `"link"`
     *  - `"unixDomainSock"`
     *  - `"pipe"`
     *  - `"notFound"`,
     */
    type: string
    size: number
  }
  /**
   * A convenient interface to the contents of the file system, and the primary means of interacting with it.
   */
  namespace FileManager {
    /**
     * Directory where scripts are stored.
     */
    const scriptsDirectory: string
    /**
     * Wether the iCloud is enabled.
     * If you are not logged into iCloud, or have not authorized the Scripting app to use iCloud features,
     * this method will return false.
     */
    const isiCloudEnabled: boolean
    /**
     * Returns the path to iCloud's `Documents` directory, if iCloud is disabled,
     * this method would throw an error, you should use `isiCloudEnabled` to check it.
     */
    const iCloudDocumentsDirectory: string
    /**
     * Returns a boolean value indicating whether WebDAV is available.
     */
    const isWebDAVAvailable: boolean
    /**
     * Returns the path to WebDAV's `Documents` directory, you should check `isWebDAVAvailable` first.
     */
    const webDAVDocumentsDirectory: string
    /**
     * Returns the path to Safari browser userscript data root directory.
     * This directory follows the Safari Browser Data storage location configured in Settings.
     */
    const safariBrowserDirectory: string
    /**
     * Returns the path to Safari browser userscript GM storage directory.
     * This directory contains the JSON files used by GM.getValue / GM.setValue.
     */
    const safariBrowserStorageDirectory: string
    /**
     * Returns the path to the directory where Safari browser userscripts save files through `GM.download`.
     * This directory follows the Safari Browser Data storage location configured in Settings.
     */
    const safariBrowserDownloadsDirectory: string
    /**
     * Returns the path to the directory where Safari browser userscripts installed from the extension popup are stored.
     */
    const safariBrowserUserscriptsDirectory: string
    /**
     * Returns a boolean value indicating whether the file is targeted for storage in iCloud.
     * @param filePath The path of the file
     */
    function isFileStoredIniCloud(filePath: string): boolean
    /**
     * Returns a boolean value indicating whether the file is downloaded from iCloud.
     * @param filePath  The path of the file
     */
    function isiCloudFileDownloaded(filePath: string): boolean
    /**
     * Download a iCloud file.
     * @param filePath The path of the file
     * @returns Returns a boolean value indicating whether the file was downloaded successful.
     */
    function downloadFileFromiCloud(filePath: string): Promise<boolean>
    /**
     * Returns the path to shared `App Group Documents` directory.
     * Files stored in this directory will not appear in the Files app,
     * but the script running in Widget can access these files.
     */
    const appGroupDocumentsDirectory: string
    /**
     * Returns the path to `Documents` directory, documents stored in ths directory can be
     * accessed using Files app, the script running in Widget cannot access these files.
     */
    const documentsDirectory: string
    /**
     * Returns the path to the temporary directory.
     */
    const temporaryDirectory: string
    /**
     * Returns the mime type of the file.
     * @param path The path of the file
     */
    function mimeType(path: string): string
    /**
     * Returns destination of a symbolic link.
     * @param path The path of the symbolic link
     */
    function destinationOfSymbolicLink(path: string): string
    /**
     * Generates a shareable URL for an iCloud file, allowing users to download the file. You need to use `try-catch` to handle the situation where this method call fails.
     * @param path The file path of the item in the cloud that you want to share. The path must be prefixed with the base path `FileManager.iCloudDocumentsDirectory` that corresponds to the item’s location. The file must be a flat file, not a bundle. The file at the specified path must already be uploaded to iCloud when you call this method.
     * @param expiration The expiration timestamp, you may ignore this parameter if you are not interested in the expiration date.
     */
    function getShareUrlOfiCloudFile(path: string, expiration?: number): string
    /**
     * Creates a directory at the specified path string.
     * @param path The path of the directory.
     * @param recursive If `true`, this method creates any nonexistent parent directories as part of creating the directory in path. If `false`, this method fails if any of the intermediate parent directories does not exist.
     */
    function createDirectory(path: string, recursive?: boolean): Promise<void>
    function createDirectorySync(path: string, recursive?: boolean): void
    /**
     * Creates a symbolic link at the specified path that points to an item at the given path.
     * @param path The file path at which to create the new symbolic link. The last path component of the path issued as the name of the link.
     * @param target The file path that contains the item to be pointed to by the link. In other words, this is the destination of the link.
     */
    function createLink(path: string, target: string): Promise<void>
    function createLinkSync(path: string, target: string): void
    /**
     * Copies the item at the specified path to a new location synchronously.
     * @param path The path to the file or directory you want to move.
     * @param newPath The path at which to place the copy of `path`. This path must include the name of the file or directory in its new location.
     */
    function copyFile(path: string, newPath: string): Promise<void>
    function copyFileSync(path: string, newPath: string): void
    /**
     * Performs a shallow search of the specified directory and returns the paths of any contained items.
     * Optionally recurses into sub-directories.
     * @param path The path to the directory whose contents you want to enumerate.
     * @param recursive Whether recurses into sub-directories.
     * @returns The result is a list of string for the directories, files, and links.
     */
    function readDirectory(path: string, recursive?: boolean): Promise<string[]>
    function readDirectorySync(path: string, recursive?: boolean): string[]
    /**
     * Returns a boolean value that indicates whether a file or directory exists at a specified path.
     * @param path The path of the file or directory
     */
    function exists(path: string): Promise<boolean>
    function existsSync(path: string): boolean
    /**
     * Add a bookmark for a file or folder. This is useful when you obtain a security-scoped file or folder path, such as a file obtained from the user via the `Photos` or `onDropContent` APIs.
     * @param path The path of the file or folder
     * @param name The name of the bookmark, you can specify a name for the bookmark, or it will be generated automatically
     * @returns The name of the bookmark or `null` if the bookmark is not created.
     */
    function addFileBookmark(path: string, name?: string): string | null
    /**
     * Remove a bookmark for a file or folder. This is useful when you have access to a security-scoped file or folder, and no longer need to access it.
     * @param name The name of the bookmark
     * @returns Returns a boolean value indicates that whether the operation is successful
     */
    function removeFileBookmark(name: string): boolean
    /**
     * Get path to a bookmarked file or folder.
     * @param name Name of a bookmark.
     */
    function bookmarkExists(name: string): boolean
    /**
     * Get all file bookmarks. File bookmarks are used to bookmark a file or a folder and read or write to it late in your script.
     * They can be created from File Bookmarks tool, they also were automatic created by Intent for Shortcuts app or Share Sheet.
     */
    function getAllFileBookmarks(): Array<{
      /**
       * Name of the bookmark.
       */
      name: string
      /**
       * The path of the bookmarked file or folder.
       */
      path: string
    }>
    /**
     * Try to get the path of a bookmarked file or folder by a given name, if the bookmark of the name is not exists, returns `null`.
     * @param name Name of a bookmark.
     */
    /** Returns null while access is unavailable or startup restoration is pending. */
    function bookmarkedPath(name: string): string | null
    /**
     * Whether path refers to a file.
     */
    function isFile(path: string): Promise<boolean>
    function isFileSync(path: string): boolean
    /**
     * Whether path refers to a directory.
     */
    function isDirectory(path: string): Promise<boolean>
    function isDirectorySync(path: string): boolean
    function isLink(path: string): Promise<boolean>
    function isLinkSync(path: string): boolean

    function isBinaryFileSync(path: string): boolean
    function isBinaryFile(path: string): Promise<boolean>
    /**
     * Reads the entire file contents as a string using the given `Encoding`.
     * @param path The path of the file
     * @param encoding
     * @returns String contents.
     */
    function readAsString(path: string, encoding?: Encoding): Promise<string>
    function readAsStringSync(path: string, encoding?: Encoding): string
    /**
     * Reads the entire file contents as a Uint8Array.
     * @param path The path of the file
     */
    function readAsBytes(path: string): Promise<Uint8Array>
    function readAsBytesSync(path: string): Uint8Array
    /**
     * Reads the entire file contents as a Data object.
     * @param path The path of the file
     */
    function readAsData(path: string): Promise<Data>
    function readAsDataSync(path: string): Data
    /**
     * Writes a string to a file.
     * @param path The path of the file
     * @param contents String contents.
     * @param encoding
     */
    function writeAsString(path: string, contents: string, encoding?: Encoding): Promise<void>
    function writeAsStringSync(path: string, contents: string, encoding?: Encoding): void
    /**
     *  Writes a Uint8Array data to a file.
     * @param path The path of the file
     * @param data A `Uint8Array` object.
     */
    function writeAsBytes(path: string, data: Uint8Array): Promise<void>
    function writeAsBytesSync(path: string, data: Uint8Array): void
    /**
     *  Writes the data to a file.
     * @param path The path of the file
     * @param data A `Data` object.
     */
    function writeAsData(path: string, data: Data): Promise<void>
    function writeAsDataSync(path: string, data: Data): void

    /**
     * Append the given text to a file at the specified file path, creating the file and its directory if they do not already exist. 
     * @param path The file path where the text should be appended.
     * @param text The text content to append.
     * @param encoding The string encoding used to convert `text` into `Data`. Defaults to `.utf8`.
     * @returns A promise that resolve after the operation is successful.
     */
    function appendText(path: string, text: string, encoding?: Encoding): Promise<void>
    function appendTextSync(path: string, text: string, encoding?: Encoding): void

    /**
     * Append the given data to a file at the specified file path, creating the file and its directory if they do not already exist. 
     * @param path The file path where the data should be appended.
     * @param data The data to append.
     * @returns A promise that resolve after the operation is successful.
     */
    function appendData(path: string, data: Data): Promise<void>
    function appendDataSync(path: string, data: Data): void

    /**
     * If `path` is a symbolic link then it is resolved and results for the resulting file are returned.
     * @param path
     * @returns FileStat object
     */
    function stat(path: string): Promise<FileStat>
    function statSync(path: string): FileStat
    /**
     * Moves the file or directory at the specified path to a new location synchronously.
     * @param path The path to the file or directory you want to move.
     * @param newPath The new path for the item in `path`. This path must include the name of the file or directory in its new location.
     */
    function rename(path: string, newPath: string): Promise<void>
    function renameSync(path: string, newPath: string): void
    /**
     * Removes the file or directory at the specified path.
     * @param path A path string indicating the file or directory to remove. If the path specifies a directory, the contents of that directory are recursively removed.
     */
    function remove(path: string): Promise<void>
    function removeSync(path: string): void
    /**
     * Zips the file or directory contents at the specified `srcPath` to the `destPath`.
     * `shouldKeepParent` indicates that the directory name of a source item should be used as root element
     * within the archive. Defaults to `true`.
     *
     * @example
     * ```ts
     * const docsDir = FileManager.documentsDirectory
     *
     * // zip a single file
     * await FileManager.zip(
     *   docsDir + '/test.txt',
     *   docsDir + '/test.zip',
     * )
     *
     * // zip a directory
     * await FileManager.zip(
     *   docsDir + '/MyScript',
     *   docsDir + '/MyScript.zip'
     * )
     * ```
     */
    function zip(srcPath: string, destPath: string, shouldKeepParent?: boolean): Promise<void>
    function zipSync(srcPath: string, destPath: string, shouldKeepParent?: boolean): void
    /**
     * Unzips the contents at the specified `srcPath` to the `destPath`.
     *
     * @example
     * ```ts
     * await FileManager.unzip(
     *   Path.join(FileManager.temporaryDirectory, 'MyScript.zip'),
     *   await FileManager.documentsDirectory
     * )
     * ```
     */
    function unzip(srcPath: string, destPath: string): Promise<void>
    function unzipSync(srcPath: string, destPath: string): void
  }


  /**
   * Share activity item. Supports text, URL strings such as `https://example.com`
   * and `file:///path/to/file`, existing absolute file paths such as
   * `/private/var/mobile/...`, or an image.
   */
  type ActivityItem = string | UIImage

  /**
   * You can share data from your script using this interface.
   */
  namespace ShareSheet {
    /**
     * Present a ShareSheet UI.
     * String items are shared as text by default. If a string is a URL such as
     * `https://example.com` or `file:///path/to/file`, it will be shared as a URL.
     * If a string is an existing absolute file path such as `/private/var/mobile/...`,
     * it will be shared as a file URL. Non-existing file paths are still shared as text.
     * @param items The array of data on which to perform the activity. You can share text, a URL string, an existing absolute file path, or UIImage.
     * @returns Returns a promise, it is fulfilled with a boolean value indicates that whether the share is completed when the sheet is dismissed.
     */
    function present(items: ActivityItem[]): Promise<boolean>
  }

  /**
   * Presents the system "Open in…" / options menu for a file, letting the user pick an app to
   * open or copy the file with.
   *
   * Note: iOS has no concept of a "default app" for a file type and no API to open a file directly
   * in its associated app — presenting this menu and letting the user choose is the only supported way.
   *
   * On iPad the menu appears as a popover anchored to the center of the current page.
   */
  namespace DocumentInteraction {
    /**
     * Presents the "Open in…" menu, listing the apps that can open or copy the file.
     * @param filePath The absolute path of an existing file.
     * @returns A promise that resolves to the bundle identifier of the app the file was sent to,
     * or `null` if the user dismissed the menu without choosing an app.
     * Rejects if the file does not exist, or if no app is available to open it.
     */
    function openInMenu(filePath: string): Promise<string | null>

    /**
     * Presents the full options menu for the file (Open in… plus actions such as Copy, Print,
     * Save to Files, and Markup, depending on the file type).
     * @param filePath The absolute path of an existing file.
     * @returns A promise that resolves to the bundle identifier of the app the file was sent to
     * if the user chose "Open in" an app, or `null` if the menu was dismissed or a non-open action
     * was performed. Rejects if the file does not exist.
     */
    function optionsMenu(filePath: string): Promise<string | null>
  }

  /**
   * Parse the QR code image file, or open the scan code page to scan.
   */
  namespace QRCode {
    /**
     * Parse QRCode file.
     * @example
     * ```ts
     * const filePath = (await FileManager.documentsDirectory()) + '/qrcode.png'
     * const result = await QRCode.parse(filePath)
     * if (result != null) {
     *   // handle QRCode result
     * }
     * ```
     */
    function parse(filePath: string): Promise<string | null>

    /**
     * Parse QRCode image.
     * @example
     * const result = await QRCode.parseImage(image)
     * if (result != null) {
     *   // handle QRCode result
     * }
     */
    function parseImage(image: UIImage): Promise<string | null>

    /**
     * Generate QRCode image.
     * @example
     * const image = await QRCode.generate('https://example.com')
     */
    function generate(text: string): Promise<UIImage | null>

    /**
     * Open the QRCode scan page and scan.
     * @example
     * const result = await QRCode.scan()
     * if (result != null) {
     *   // handle result
     * }
     */
    function scan(): Promise<string | null>
  }

  class LivePhoto {
    private constructor()
    /**
     * The size of the live photo
     */
    readonly size: Size

    /**
     * Get the resources of the live photo.
     * @returns A promise that resolves to an array of objects containing the data, assetLocalIdentifier, contentType, originalFilename, pixelHeight, and pixelWidth of the live photo.
     */
    getAssetResources(): Promise<{
      data: Data
      assetLocalIdentifier: string
      contentType: UTType
      originalFilename: string
      pixelHeight: number
      pixelWidth: number
    }[]>

    /**
     * Asynchronously loads a Live Photo from the specified resource files.
     * @param options The options for the live photo
     * @param options.imagePath The path to the image file.
     * @param options.videoPath The path to the video file.
     * @param options.targetSize The target size of Live Photo to be returned. Pass null to obtain the requested Live Photo at its original size.
     * @param options.placeholderImage The placeholder image to use while the live photo loads.
     * @param options.contentMode The content mode of the placeholder image.
     * @param options.onResult A callback to be called when image loading is complete, providing the
     * requested Live Photo or information about the status of the request. This callback will be called multiple times.
     * The block takes the following parameters:
     *   - `result`: The requested Live Photo object.
     *   - `info`: A map providing information about the status of the request.
     *     - `error`: An error message, if the request failed.
     *     - `degraded`: A Boolean value indicating whether the live photo is degraded.
     *     - `cancelled`: A Boolean value indicating whether the request was cancelled.
     * @returns Returns a promise that resolves a cancellable function, you can call this function to cancel the loading.
     */
    static from(options: {
      imagePath: string
      videoPath: string
      targetSize?: Size | null
      placeholderImage: UIImage | null
      contentMode?: "aspectFit" | "aspectFill"
      onResult: (result: LivePhoto | null, info: {
        error: string | null
        degraded: boolean | null
        cancelled: boolean | null
      }) => void
    }): Promise<() => void>

    /**
     * Turns an ordinary local video into a Live Photo resource pair that
     * `Photos.saveLivePhoto` accepts.
     *
     * A Live Photo is not just "a photo plus a video": the Photo Library only pairs the two
     * when the still image and the movie share a Live Photo asset identifier, and the movie
     * carries a still-image-time metadata track. A plain `.mp4` plus a frame grabbed with
     * `AVAsset` is rejected with `PHPhotosErrorDomain 3302`. This method writes all of that
     * for you, so you never have to build the metadata by hand.
     *
     * The source video is trimmed around `stillTime`, its orientation is preserved, and both
     * output files are written to the temporary directory unless you pass explicit paths.
     *
     * @example
     * const pair = await LivePhoto.createFromVideo({ videoPath })
     * await Photos.saveLivePhoto({
     *   imagePath: pair.imagePath,
     *   videoPath: pair.videoPath,
     * })
     */
    static createFromVideo(options: {
      /** Path of the local source video (mov / mp4 / any container AVFoundation can read). */
      videoPath: string
      /** Where to write the still image. Defaults to a file in the temporary directory. */
      imageOutputPath?: string
      /**
       * Where to write the paired movie. Defaults to a file in the temporary directory.
       * Must end with `.mov` — the Photo Library does not accept `.mp4` as a paired video.
       */
      videoOutputPath?: string
      /**
       * Which moment becomes the still cover, in seconds from the start of the source video.
       * Defaults to the middle of the source. Values outside the video are clamped.
       */
      stillTime?: number
      /**
       * Maximum length of the paired movie in seconds. Defaults to 10. The kept window is
       * centred on `stillTime`.
       *
       * There is no upper limit other than the source video itself — pass a larger number,
       * or `Infinity`, to keep the whole thing. Bear in mind that a very long Live Photo is
       * still stored as one item in the photo library, and how the library plays it back is
       * up to iOS.
       */
      maxDuration?: number
      /** Still image format. Defaults to `"jpeg"`. */
      imageFormat?: "jpeg" | "heic"
      /** Lossy compression quality 0..1 for the still image. Defaults to 0.9. */
      quality?: number
      /** Whether to keep the source audio track. Defaults to `true`. */
      includeAudio?: boolean
      /**
       * Reuse a specific Live Photo asset identifier. Normally you should omit this and let
       * a fresh one be generated.
       *
       * Must be a UUID string — the field that carries it inside the still image is
       * fixed-length, so any other shape would be padded and would no longer match the
       * movie. A non-UUID value is rejected.
       */
      assetIdentifier?: string
    }): Promise<{
      /** Path of the still image; pass this to `Photos.saveLivePhoto`. */
      imagePath: string
      /** Path of the paired `.mov`; pass this to `Photos.saveLivePhoto`. */
      videoPath: string
      /** The identifier shared by the still image and the movie. */
      assetIdentifier: string
      /** Length of the paired movie, in seconds. */
      duration: number
      /** The still moment, in seconds from the start of the **output** movie. */
      stillTime: number
      /** Pixel width of the still image. */
      width: number
      /** Pixel height of the still image. */
      height: number
      /**
       * `true` when the source track could not be copied as-is and had to be re-encoded,
       * which is slower and slightly lossy. Most videos copy through untouched.
       */
      reencoded: boolean
    }>
  }

  /**
   * The interface that represents a filter that can be applied to the `Photos.pick` method.
   */
  class PHPickerFilter {
    private constructor()

    static bursts(): PHPickerFilter
    static cinematicVideos(): PHPickerFilter
    static depthEffectPhotos(): PHPickerFilter
    static livePhotos(): PHPickerFilter
    static images(): PHPickerFilter
    static panoramas(): PHPickerFilter
    static screenRecordings(): PHPickerFilter
    static screenshots(): PHPickerFilter
    static videos(): PHPickerFilter
    static slomoVideos(): PHPickerFilter
    static timelapseVideos(): PHPickerFilter
    static all(filters: PHPickerFilter[]): PHPickerFilter
    static any(filters: PHPickerFilter[]): PHPickerFilter
    static not(filter: PHPickerFilter): PHPickerFilter
  }

  class PHPickerResult {
    private constructor()

    /**
     * The item provider of the result
     */
    readonly itemProvider: ItemProvider

    /**
     * Reads the result as a live photo, if this result can be read as a live photo, returns a promise that resolves to the live photo, otherwise returns null, or rejects with an error.
     */
    livePhoto(): Promise<LivePhoto | null>

    /**
     * Reads the result as a UIImage, if this result can be read as a UIImage, returns a promise that resolves to the UIImage, otherwise returns null, or rejects with an error.
     */
    uiImage(): Promise<UIImage | null>

    /**
     * Reads the result as an image, if this result can be read as an image, the image will be copy to the app group's sandbox, returns a promise that resolves to the image path, otherwise returns null, or rejects with an error. You should delete the image file when you no longer need it.
     */
    imagePath(): Promise<string | null>

    /**
     * Reads the result as a video, if this result can be read as a video, the video will be copy to the app group's sandbox, returns a promise that resolves to the video path, otherwise returns null, or rejects with an error. You should delete the video file when you no longer need it.
     */
    videoPath(): Promise<string | null>
  }

  /**
   * The media subtype of a photo asset.
   */
  type PHAssetMediaSubtype =
    | "photoPanorama"
    | "photoHDR"
    | "photoScreenshot"
    | "photoLive"
    | "photoDepthEffect"
    | "videoStreamed"
    | "videoHighFrameRate"
    | "videoTimelapse"

  /**
   * Options for fetching photo assets from the library.
   */
  type PHFetchOptions = {
    /**
     * Only fetch assets of this media type.
     */
    mediaType?: "image" | "video" | "audio"
    /**
     * Only fetch assets matching any of these media subtypes.
     */
    mediaSubtypes?: PHAssetMediaSubtype[]
    /**
     * Only fetch favorite assets.
     */
    favoritesOnly?: boolean
    /**
     * Whether to include hidden assets. Defaults to false.
     */
    includeHidden?: boolean
    /**
     * Whether to include all assets from bursts. Defaults to false.
     */
    includeAllBurstAssets?: boolean
    /**
     * The key to sort by. Defaults to "creationDate".
     */
    sortBy?: "creationDate" | "modificationDate"
    /**
     * Whether to sort in ascending order. Defaults to false (newest first).
     */
    ascending?: boolean
    /**
     * The maximum number of assets to fetch. 0 means no limit.
     */
    limit?: number
    /**
     * Only fetch assets created at or after this timestamp (milliseconds since epoch).
     */
    createdAfter?: number
    /**
     * Only fetch assets created at or before this timestamp (milliseconds since epoch).
     */
    createdBefore?: number
  }

  /**
   * The geographic location attached to a photo asset.
   */
  type PHAssetLocation = {
    latitude: number
    longitude: number
    altitude: number
    horizontalAccuracy: number
    verticalAccuracy: number
    speed: number
    course: number
    /**
     * The time at which this location was determined (milliseconds since epoch).
     */
    timestamp: number
  }

  /**
   * A representation of an image, video, or Live Photo in the user's photo library.
   * Obtain instances via `Photos.fetchAssets`, `Photos.fetchAsset`, or `PHAssetCollection.fetchAssets`.
   */
  class PHAsset {
    private constructor()

    /**
     * The unique, persistent identifier of the asset. You can store this and use
     * `Photos.fetchAsset(localIdentifier)` to retrieve the asset later.
     */
    readonly localIdentifier: string
    /**
     * The media type of the asset.
     */
    readonly mediaType: "image" | "video" | "audio" | "unknown"
    /**
     * The media subtypes of the asset (e.g. "photoLive", "photoHDR", "photoScreenshot").
     */
    readonly mediaSubtypes: PHAssetMediaSubtype[]
    /**
     * The width, in pixels, of the asset.
     */
    readonly pixelWidth: number
    /**
     * The height, in pixels, of the asset.
     */
    readonly pixelHeight: number
    /**
     * The date the asset was created (milliseconds since epoch), or null if unknown.
     */
    readonly creationDate: number | null
    /**
     * The date the asset was last modified (milliseconds since epoch), or null if unknown.
     */
    readonly modificationDate: number | null
    /**
     * The duration, in seconds, of the asset. 0 for images.
     */
    readonly duration: number
    /**
     * Whether the asset is marked as a favorite.
     */
    readonly isFavorite: boolean
    /**
     * Whether the asset is hidden.
     */
    readonly isHidden: boolean
    /**
     * The geographic location attached to the asset, or null if none.
     */
    readonly location: PHAssetLocation | null
    /**
     * The unique identifier shared by photos in the same burst sequence, or null.
     */
    readonly burstIdentifier: string | null
    /**
     * Whether the asset is the representative photo of a burst sequence.
     */
    readonly representsBurst: boolean
    /**
     * The source of the asset.
     */
    readonly sourceType: "userLibrary" | "cloudShared" | "itunesSynced" | "unknown"

    /**
     * Request a UIImage representation of the asset.
     * @param options Request options.
     * @param options.targetWidth The desired width in pixels. Omit to use the original size.
     * @param options.targetHeight The desired height in pixels. Omit to use the original size.
     * @param options.contentMode How the image fits the target size. Defaults to "aspectFit".
     * @param options.deliveryMode The desired image quality and delivery behavior. Defaults to "highQualityFormat".
     * @param options.version The version of the asset to request. Defaults to "current".
     * @param options.allowNetworkAccess Whether to allow downloading from iCloud. Defaults to true.
     * @returns A promise that resolves to a UIImage, or null if unavailable.
     */
    requestImage(options?: {
      targetWidth?: number
      targetHeight?: number
      contentMode?: "aspectFit" | "aspectFill"
      deliveryMode?: "opportunistic" | "highQualityFormat" | "fastFormat"
      version?: "current" | "original" | "unadjusted"
      allowNetworkAccess?: boolean
    }): Promise<UIImage | null>

    /**
     * Request the original file data of the asset.
     * @param options Request options.
     * @returns A promise that resolves to the data, uniform type identifier, and EXIF orientation, or null.
     */
    requestImageData(options?: {
      version?: "current" | "original" | "unadjusted"
      allowNetworkAccess?: boolean
    }): Promise<{ data: Data; uti: UTType; orientation: number } | null>

    /**
     * Export the video of the asset to a temporary file in the app's sandbox and resolve its path.
     * You should delete the file when you no longer need it.
     * @returns A promise that resolves to the file path, or null if the asset has no video.
     */
    requestVideoURL(options?: {
      version?: "current" | "original" | "unadjusted"
      allowNetworkAccess?: boolean
    }): Promise<string | null>

    /**
     * Request a LivePhoto representation of the asset.
     * @returns A promise that resolves to a LivePhoto, or null if the asset is not a Live Photo.
     */
    requestLivePhoto(options?: {
      targetWidth?: number
      targetHeight?: number
      allowNetworkAccess?: boolean
    }): Promise<LivePhoto | null>

    /**
     * Mark or unmark the asset as a favorite.
     * @returns A promise that resolves to whether the change succeeded.
     */
    setFavorite(value: boolean): Promise<boolean>

    /**
     * Delete the asset from the library. The system presents a confirmation prompt.
     * @returns A promise that resolves to true if deleted, or false if the user cancelled.
     */
    delete(): Promise<boolean>
  }

  /**
   * A collection of photo assets, such as an album or smart album.
   * Obtain instances via `Photos.fetchAlbums`, `Photos.fetchAlbum`, or `Photos.createAlbum`.
   */
  class PHAssetCollection {
    private constructor()

    /**
     * The unique, persistent identifier of the collection.
     */
    readonly localIdentifier: string
    /**
     * The localized title of the collection, or null.
     */
    readonly title: string | null
    /**
     * The type of the collection.
     */
    readonly type: "album" | "smartAlbum" | "moment"
    /**
     * The subtype of the collection (e.g. "smartAlbumUserLibrary", "smartAlbumFavorites", "albumRegular").
     */
    readonly subtype: string
    /**
     * The number of assets in the collection. Uses the library's fast estimate when
     * available, otherwise falls back to an exact count (common for smart albums).
     */
    readonly estimatedAssetCount: number
    /**
     * The earliest creation date among assets in the collection (milliseconds since epoch), or null.
     */
    readonly startDate: number | null
    /**
     * The latest creation date among assets in the collection (milliseconds since epoch), or null.
     */
    readonly endDate: number | null

    /**
     * Fetch the assets contained in this collection.
     * @param options Fetch options.
     */
    fetchAssets(options?: PHFetchOptions): Promise<PHAsset[]>

    /**
     * Add assets to this collection. Only valid for user-created albums.
     * @returns A promise that resolves to whether the change succeeded.
     */
    addAssets(assets: PHAsset[]): Promise<boolean>

    /**
     * Remove assets from this collection. Only valid for user-created albums.
     * @returns A promise that resolves to whether the change succeeded.
     */
    removeAssets(assets: PHAsset[]): Promise<boolean>
  }

  /**
   * The interface that manages access and changes to the user’s photo library.
   */
  namespace Photos {

    /**
     * The information about the captured media.
     */
    type CaptureInfo = {
      /**
       * The cropping rectangle that was applied to the original image.
       */
      cropRect: {
        x: number
        y: number
        width: number
        height: number
      } | null
      /**
       * The original image of the captured photo.
       */
      originalImage: UIImage | null
      /**
       * The edited image of the captured photo.
       */
      editedImage: UIImage | null
      /**
       * The image path of the captured photo.
       */
      imagePath: string | null
      /**
       * The metadata of the captured photo.
       */
      mediaMetadata: Record<string, any> | null
      /**
       * The video path of the captured video.
       */
      mediaPath: string | null
      /**
       * The media type of the captured media.
       */
      mediaType: string | null
    }

    /**
     * Get the available media types from the Photos app.
     */
    function availableMediaTypes(): string[] | null

    /**
     * Capture a photo or video.
     * @param options The options for capture
     * @param options.mode The capture mode, either "photo" or "video".
     * @param options.mediaTypes The media types to capture, such as ["public.image", "public.movie"].
     * @param options.allowsEditing A Boolean value indicating whether the captured media can be edited.
     * @param options.cameraDevice The camera device to use, either "rear" or "front". Defaults to "rear".
     * @param options.cameraFlashMode The flash mode to use, either "auto", "on", or "off". Defaults to "auto".
     * @param options.videoMaximumDuration The maximum duration of the video capture, in seconds. Defaults to 600. This value is ignored if the mode is "photo".
     * @param options.videoQuality The quality of the video capture, either "low", "medium", "high", "640x480", "iFrame960x540", or "iFrame1280x720". Defaults to "medium".
     * @returns A promise that resolves to a CaptureInfo object, or null if the capture is canceled.
     */
    function capture(options: {
      mode: "photo" | "video"
      mediaTypes: UTType[]
      allowsEditing?: boolean
      cameraDevice?: "rear" | "front"
      cameraFlashMode?: "auto" | "on" | "off"
      videoMaximumDuration?: DurationInSeconds
      videoQuality?: "low" | "medium" | "high" | "640x480" | "iFrame960x540" | "iFrame1280x720"
    }): Promise<CaptureInfo | null>

    /**
     * Present a photo picker dialog and pick limited number of photos.
     * @param options The options for pick
     * @param options.mode This property offers two ways that photos lay out in the picker:
     *   - A linear mode (compact), in which photos form a line in a smaller area in the picker
     *   - A two-dimensional mode (default), in which photos form a grid in a larger area in the picker
     * @param options.filter The filter for the picker
     * @param options.limit The limited number of photos, defaults to 1.
     */
    function pick(options?: {
      mode?: "default" | "compact"
      filter?: PHPickerFilter
      limit?: number
    }): Promise<PHPickerResult[]>

    /**
     * Get the latest specified number of photos from the Photos app.
     * @param count The number of photos you want.
     */
    function getLatestPhotos(count: number): Promise<UIImage[] | null>
    /**
     * Present a photo picker dialog and pick limited number of photos.
     * @param count The limited number of photos.
     */
    function pickPhotos(count: number): Promise<UIImage[]>
    /**
     * Take a photo, returns a Promise provides a UIImage  when fulfilled.
     */
    function takePhoto(): Promise<UIImage | null>
    /**
     * Save an image by path to the Photos app.
     * @param path The path of the image
     * @param options The option for saving image
     * @param options.fileName The optional image name
     * @returns Returns a promise that resolves a boolean value indicates that whether the operation is successful
     */
    function savePhoto(path: string, options?: {
      /**
       * The optional photo name.
       */
      fileName?: string
      /**
       * Whether to move the file to the Photos app, or just copy it.
       */
      shouldMoveFile?: boolean
    }): Promise<boolean>
    /**
     * Save an image data to the Photos app.
     * @param image The image data
     * @param options The option for saving image
     * @param options.fileName The optional image name
     * @returns Returns a promise that resolves a boolean value indicates that whether the operation is successful
     */
    function savePhoto(image: Data, options?: {
      /**
       * The optional photo name.
       */
      fileName?: string
    }): Promise<boolean>
    /**
     * Save a video data to the Photos app.
     * @param path The path of the video file
     * @param options The option for saving video
     * @returns Returns a promise that resolves a boolean value indicates that whether the operation is successful
     */
    function saveVideo(path: string, options?: {
      /**
       * The optional video name.
       */
      fileName?: string
      /**
       * Whether to move the file to the Photos app, or just copy it.
       */
      shouldMoveFile?: boolean
    }): Promise<boolean>
    /**
     * Save a video data to the Photos app.
     * @param video The video data
     * @param options The option for saving video
     * @returns Returns a promise that resolves a boolean value indicates that whether the operation is successful
     */
    function saveVideo(video: Data, options?: {
      /**
       * The optional photo name.
       */
      fileName?: string
    }): Promise<boolean>
    /**
     * Save a live photo to the Photos app
     *
     * The two files must be a matching pair: the still image and the movie have to share a
     * Live Photo asset identifier, and the movie needs a still-image-time metadata track.
     * An arbitrary photo plus an arbitrary video is rejected with `PHPhotosErrorDomain 3302`.
     * Use `LivePhoto.createFromVideo(...)` to build a valid pair from an ordinary video, or
     * `AVCapturePhotoOutput.capturePhoto` with `livePhotoMovieFile` to capture one directly.
     *
     * @param imagePath The path of the image
     * @param videoPath The path of the video
     * @param shouldMoveFile If true, the file will be moved to the Photos app, otherwise it will be copied. Defaults to false.
     * @returns Returns a promise that resolves when the operation is complete, or rejects with an error if the operation fails.
     */
    function saveLivePhoto(options: { imagePath: string, videoPath: string, shouldMoveFile?: boolean }): Promise<void>

    /**
     * Get the current authorization status for the photo library, without prompting.
     * Access is requested automatically the first time you read or write the library.
     * @param accessLevel The access level to query. Defaults to "readWrite".
     */
    function authorizationStatus(accessLevel?: "addOnly" | "readWrite"): "notDetermined" | "restricted" | "denied" | "authorized" | "limited"

    /**
     * Fetch assets from the photo library matching the given options.
     * @param options Fetch options. Omit to fetch all assets (newest first).
     */
    function fetchAssets(options?: PHFetchOptions): Promise<PHAsset[]>
    /**
     * Fetch assets by their local identifiers, preserving the requested order where possible.
     * @param localIdentifiers The local identifiers of the assets to fetch.
     */
    function fetchAssets(localIdentifiers: string[]): Promise<PHAsset[]>
    /**
     * Fetch a single asset by its local identifier.
     * @param localIdentifier The local identifier of the asset.
     * @returns A promise that resolves to the asset, or null if not found.
     */
    function fetchAsset(localIdentifier: string): Promise<PHAsset | null>

    /**
     * Fetch albums and smart albums from the photo library.
     * @param options Filter options.
     * @param options.type Only fetch collections of this type. Omit to fetch both albums and smart albums.
     * @param options.assetCollectionSubtype Only fetch collections of this subtype.
     */
    function fetchAlbums(options?: {
      type?: "album" | "smartAlbum"
      assetCollectionSubtype?: string
    }): Promise<PHAssetCollection[]>
    /**
     * Fetch a single album by its local identifier.
     * @returns A promise that resolves to the album, or null if not found.
     */
    function fetchAlbum(localIdentifier: string): Promise<PHAssetCollection | null>
    /**
     * Create a new user album with the given title.
     * @returns A promise that resolves to the created album, or null on failure.
     */
    function createAlbum(title: string): Promise<PHAssetCollection | null>
    /**
     * Delete the given albums. The system presents a confirmation prompt.
     * @returns A promise that resolves to whether the deletion succeeded.
     */
    function deleteAlbums(albums: PHAssetCollection[]): Promise<boolean>

    /**
     * Delete the given assets from the library. The system presents a confirmation prompt.
     * @returns A promise that resolves to true if deleted, or false if the user cancelled.
     */
    function deleteAssets(assets: PHAsset[]): Promise<boolean>
  }

  /**
   * The current state of a drop.
   */
  class DropInfo {
    private constructor()

    /**
     * The location of the drag in the coordinate space of the drop view.
     */
    readonly location: Point
    /**
     * Indicates whether at least one item conforms to at least one of the specified uniform type identifiers.
     * @param types The uniform type identifiers to query for.
     */
    hasItemsConforming(types: UTType[]): boolean
    /**
     * Finds item providers that conform to at least one of the specified uniform type identifiers. This function is only valid during the `onDrop.performDrop` action.
     * @param types The uniform type identifiers to query for.
     * @returns The item providers that conforms to contentTypes.
     */
    itemProviders(types: UTType[]): ItemProvider[]
  }

  /**
   * The ItemProvider class is used to provide data for a file or file system item.
   */
  class ItemProvider {
    constructor()

    /**
     * The types that the item provider can provide.
     */
    readonly registeredTypes: UTType[]

    /**
     * The types that the item provider can provide in place.
     */
    readonly registeredInPlaceTypes: UTType[]

    /**
     * Returns a Boolean value indicating whether an item provider contains a data representation conforming to a specified universal type identifier.
     */
    hasItemConforming(type: UTType): boolean
    /**
     * Returns a Boolean value indicating whether an item provider contains a data representation conforming to a specified universal type identifier.
     */
    hasRepresentationConforming(type: UTType): boolean
    /**
     * Returns a Boolean value indicating whether an item provider contains a data representation conforming to a specified universal type identifier and to specified open-in-place behavior.
     */
    hasInPlaceRepresentationConforming(type: UTType): boolean

    /**
     * Checks whether the item provider can load a UIImage object.
     */
    canLoadUIImage(): boolean
    /**
     * Checks whether the item provider can load a LivePhoto object.
     */
    canLoadLivePhoto(): boolean

    /**
     * Loads a UIImage object from the item provider.
     */
    loadUIImage(): Promise<UIImage | null>
    /**
     * Loads a PHLivePhoto object from the item provider.
     */
    loadLivePhoto(): Promise<LivePhoto | null>
    /**
     * Loads a URL string from the item provider.
     */
    loadURL(): Promise<string | null>
    /**
     * Loads a text string from the item provider.
     */
    loadText(): Promise<string | null>
    /**
     * Asynchronously copies the provided, typed data into a generic data object.
     * @param type The type of data to load
     * @returns Returns a promise that resolves to the data or null.
     */
    loadData(type: UTType): Promise<Data | null>
    /**
     * Loads a file path from the item provider. If the item provide can load data as the specified type, this file will be copied to the app group's temporary directory and the file path will be returned, otherwise null will be returned.
     * @param type The type of data to load
     * @returns Returns a promise that resolves to the file path or null.
     */
    loadFilePath(type: UTType): Promise<string | null>

    /**
     * Creates an item provider from a UIImage object.
     */
    static fromUIImage(image: UIImage): ItemProvider
    /**
     * Creates an item provider from a text string.
     */
    static fromText(text: string): ItemProvider
    /**
     * Creates an item provider from a URL string, or null if the URL string is invalid.
     */
    static fromURL(url: string): ItemProvider | null
    /**
     * Creates an item provider from a file path.
     */
    static fromFilePath(path: string): ItemProvider
  }

  type PickFilesOption = {
    /**
     * The initial directory that the document picker displays.
     */
    initialDirectory?: string
    /**
     * An array of uniform type identifiers for the document picker to display.
     * For more information, see [Uniform Type Identifiers.](https://developer.apple.com/documentation/uniformtypeidentifiers/uttype-swift.struct)
     */
    types?: UTType[]
    /**
     * Defaults to true.
     */
    shouldShowFileExtensions?: boolean
    /**
     * Defaults to false.
     */
    allowsMultipleSelection?: boolean
  }

  type PickFileBookmarkOptions = {
    /**
     * The preferred bookmark name. If omitted, the selected file name is used.
     * When the name already exists, the user will be asked to choose another name.
     */
    preferredName?: string
    /**
     * The initial directory that the document picker displays.
     */
    initialDirectory?: string
    /**
     * An array of uniform type identifiers for the document picker to display.
     * For more information, see [Uniform Type Identifiers.](https://developer.apple.com/documentation/uniformtypeidentifiers/uttype-swift.struct)
     */
    types?: UTType[]
    /**
     * Defaults to true.
     */
    shouldShowFileExtensions?: boolean
  }

  type PickDirectoryBookmarkOptions = {
    /**
     * The preferred bookmark name. If omitted, the selected directory name is used.
     * When the name already exists, the user will be asked to choose another name.
     */
    preferredName?: string
    /**
     * The initial directory that the document picker displays.
     */
    initialDirectory?: string
  }

  type DocumentPickerBookmarkResult = {
    /**
     * The selected file or directory path.
     */
    path: string
    /**
     * The bookmark name that was saved. This may differ from the preferred name.
     */
    bookmarkName: string
  }

  type ExportFilesOptions = {
    /**
     * The initial directory that the document picker displays.
     */
    initialDirectory?: string

    /**
     * The files for exporting.
     */
    files: {
      /**
       * File data.
       */
      data: Data
      /**
       * File name.
       */
      name: string
    }[]
  }


  /**
   * Type definition for iOS UTType identifiers
   * Reference: https://developer.apple.com/documentation/uniformtypeidentifiers/system_declared_uniform_type_identifiers
   */
  type UTType =
    // 3D content
    | "public.3d-content"
    | "com.pixar.universal-scene-description"
    | "com.pixar.universal-scene-description-mobile"

    // Apple 3D content
    | "com.apple.reality"
    | "com.apple.scenekit.scene"
    | "com.apple.arobject"

    // Apple file system objects
    | "public.directory"
    | "public.symlink"
    | "public.mount-point"
    | "com.apple.alias-file"
    | "public.folder"
    | "public.volume"
    | "public.disk-image"

    // Apple image formats
    | "public.heic"
    | "public.heif"
    | "com.apple.live-photo"

    // Apple system types
    | "com.apple.framework"
    | "com.apple.application-bundle"
    | "com.apple.application-and-system-extension"
    | "com.apple.metadata-importer"
    | "com.apple.quicklook-generator"
    | "com.apple.xpc-service"
    | "com.apple.systempreference.prefpane"

    // Application files
    | "com.adobe.pdf"
    | "com.apple.rtfd"
    | "com.apple.flat-rtfd"
    | "org.idpf.epub-container"

    // Audio
    | "public.mp3"
    | "public.aiff-audio"
    | "com.microsoft.waveform-audio"
    | "public.midi-audio"
    | "public.playlist"
    | "public.m3u-playlist"

    // Audio and video
    | "com.apple.quicktime-movie"
    | "public.mpeg"
    | "public.mpeg-2-video"
    | "public.mpeg-2-transport-stream"
    | "public.mpeg-4"
    | "public.mpeg-4-audio"
    | "com.apple.protected-mpeg-4-video"
    | "com.apple.protected-mpeg-4-audio"
    | "public.avi"

    // Compiled programming language sources
    | "public.assembly-source"
    | "public.c-header"
    | "public.c-source"
    | "public.c-plus-plus-header"
    | "public.c-plus-plus-source"
    | "public.objective-c-plus-plus-source"
    | "public.objective-c-source"
    | "public.swift-source"

    // Compressed archives
    | "public.archive"
    | "public.zip-archive"
    | "org.gnu.gnu-zip-archive"
    | "public.bzip2-archive"
    | "com.apple.archive"

    // Cryptographic files
    | "com.rsa.pkcs-12"
    | "public.x509-certificate"

    // Data interchange formats
    | "public.delimited-values-text"
    | "public.comma-separated-values-text"
    | "public.tab-separated-values-text"
    | "public.utf8-tab-separated-values-text"
    | "public.rtf"
    | "public.xml"
    | "public.yaml"
    | "public.json"
    | "public.vcard"

    // Executables
    | "public.executable"
    | "public.unix-executable"
    | "public.windows-executable"

    // Icon images
    | "com.microsoft.ico"
    | "com.apple.icns"

    // Images
    | "public.png"
    | "com.compuserve.gif"
    | "public.jpeg"
    | "org.webmproject.webp"
    | "public.tiff"
    | "com.microsoft.bmp"
    | "public.svg-image"
    | "public.camera-raw-image"

    // Internet-specific
    | "public.html"
    | "com.apple.webarchive"
    | "com.apple.internet-location"
    | "com.microsoft.internet-shortcut"

    // Property lists
    | "com.apple.property-list"
    | "com.apple.xml-property-list"
    | "com.apple.binary-property-list"

    // Shazam
    | "com.apple.shazamsignature"
    | "com.apple.shazamcatalog"

    // Scripted programming language sources
    | "public.script"
    | "com.apple.applescript.text"
    | "com.netscape.javascript-source"
    | "com.apple.applescript.script"
    | "com.apple.applescript.script-bundle"
    | "public.make-source"
    | "public.shell-script"
    | "public.python-script"
    | "public.ruby-script"
    | "public.perl-script"
    | "public.php-script"

    // Text files
    | "public.text"
    | "public.plain-text"
    | "public.utf8-plain-text"
    | "public.utf16-plain-text"
    | "public.utf16-external-plain-text"

    // URLs
    | "public.url"
    | "public.file-url"
    | "com.apple.bookmark"

    // Apple system base types
    | "public.item"
    | "public.content"
    | "public.composite-content"
    | "public.data"
    | "com.apple.resolvable"
    | "com.apple.package"
    | "com.apple.bundle"
    | "com.apple.plugin"
    | "com.apple.application"
    | "public.source-code"
    | "public.bookmark"
    | "public.log"

    // Application base types
    | "public.spreadsheet"
    | "public.presentation"
    | "public.database"
    | "public.message"
    | "public.contact"
    | "public.calendar-event"
    | "public.to-do-item"
    | "public.email-message"
    | "public.font"

    // Image, audio, and video base types
    | "public.image"
    | "public.audio"
    | "public.audiovisual-content"
    | "public.movie"
    | "public.video"

    // Tag classes
    | "public.filename-extension"
    | "public.mime-type"



  /**
   * Pick files from Files app.
   */
  namespace DocumentPicker {
    /**
     * Pick files from documents.
     * @example
     * ```ts
     * async function run() {
     *   const imageFilePath = await DocumentPicker.pickFiles()
     *   if (imageFilePath != null) {
     *     // ...
     *   }
     * }
     * run()
     * ```
     */
    function pickFiles(options?: PickFilesOption): Promise<string[]>
    /**
     * Pick a directory.
     * @param initialDirectory The initial directory that the document picker displays.
     * @example
     * ```ts
     * const selectedDirectory = await DocumentPicker.pickDirectory()
     * if (selectedDirectory == null) {
     *   // user canceled the picker
     * }
     * ```
     */
    function pickDirectory(initialDirectory?: string): Promise<string | null>
    /**
     * Pick a file and save it as a persistent security-scoped bookmark.
     *
     * Unlike `pickFiles`, this method stores a bookmark that can be used by
     * later script runs with `FileManager.bookmarkedPath(bookmarkName)`.
     * If the preferred name already exists, the user will be asked to rename it.
     */
    function pickFileBookmark(options?: PickFileBookmarkOptions): Promise<DocumentPickerBookmarkResult | null>
    /**
     * Pick a directory and save it as a persistent security-scoped bookmark.
     *
     * Unlike `pickDirectory`, this method stores a bookmark that can be used by
     * later script runs with `FileManager.bookmarkedPath(bookmarkName)`.
     * If the preferred name already exists, the user will be asked to rename it.
     */
    function pickDirectoryBookmark(options?: PickDirectoryBookmarkOptions): Promise<DocumentPickerBookmarkResult | null>
    /**
     * Exports files.
     * @example
     * ```ts
     * async function run() {
     *   const textContent = "Hello Scripting!"
     *   const result = await DocumentPicker.exportFiles({
     *     files: [
     *       {
     *         data: Data.fromString(textContent)!,
     *         name: 'greeting.txt',
     *       }
     *     ]
     *   })
     *
     *   if (result.length > 0) {
     *     console.log('Exported files: ', result)
     *   }
     * }
     * run()
     * ```
     */
    function exportFiles(options: ExportFilesOptions): Promise<string[]>
    /**
     * When you no longer need access to the files or directories those pick by `DocumentPicker` and automatic make the resource available to your script, such as one returned by resolving a security-scoped bookmark, call this method to relinquish access.
     */
    function stopAcessingSecurityScopedResources(): void
  }

  /**
   * This namespace contains methods for picking fonts.
   */
  namespace FontPicker {

    /**
     * Pick a font.
     * @example
     * ```ts
     * const fontPostscriptName = await FontPicker.pickFont()
     * if (fontPostscriptName == null) {
     *   // user canceled the picker
     * }
     * ```
     */
    function pickFont(): Promise<string | null>
  }

  /**
   * Providing a persistent store for simple data. All data is deafult stored in current script's private domain, and you can set `shared` option to true to store data in shared domain, so the other scripts can access it.
   *
   * Data is persisted to disk asynchronously.
   *
   * The follow data types are supported:
   *  - `string`
   *  - `number`
   *  - `boolean`
   *  - `JSON`
   *  - `Data` (use `setData` or `getData` methods)
   */
  namespace Storage {
    /**
     * Saves a `value` to persistent storage in the background.
     * @param key The key for the value to be stored.
     * @param value The value to store, it can be `string`, `number`, `boolean` or `JSON`.
     * @param options The options for the storage, if `shared` is true, the data will be stored in shared domain.
     * @returns A boolean indicates whether the operation was successful.
     */
    function set<T>(key: string, value: T, options?: { shared: boolean }): boolean
    /**
     * Reads a value from persistent storage, if the value of the key is not exists, returns `null`.
     * @param key The key for the value to be retrieved.
     * @param options The options for the storage, if `shared` is true, the data will be retrieved from shared domain.
     * @returns The value associated with the key, or `null` if the key does not exist.
     */
    function get<T>(key: string, options?: { shared: boolean }): T | null
    /**
     * Saves a `Data` to persistent storage in the background.
     * @param key The key for the value to be stored.
     * @param data The `Data` to store.
     * @param options The options for the storage, if `shared` is true, the data will be stored in shared domain.
     */
    function setData(key: string, data: Data, options?: { shared: boolean }): void
    /**
     * Reads a `Data` from persistent storage, if the value of the key is not exists, returns `null`.
     * @param key The key for the value to be retrieved.
     * @param options The options for the storage, if `shared` is true, the data will be retrieved from shared domain.
     * @returns The `Data` associated with the key, or `null` if the key does not exist.
     */
    function getData(key: string, options?: { shared: boolean }): Data | null
    /**
     * Removes an entry from persistent storage.
     * @param key The key for the value to be removed.
     * @param options The options for the storage, if `shared` is true, the data will be removed from shared domain.
     */
    function remove(key: string, options?: { shared: boolean }): void
    /**
     * Returns true if the persistent storage contains the given `key`.
     * @param key The key to check for existence.
     * @param options The options for the storage, if `shared` is true, the data will be checked from shared domain.
     * @returns A boolean value indicating whether the persistent storage contains the given key.
     */
    function contains(key: string, options?: { shared: boolean }): boolean
    /**
     * Removes all entries from the persistent storage.
     */
    function clear(): void
    /**
     * Returns an array of all keys in the persistent storage.
     */
    function keys(): string[]
  }

  /**
   * An iCloud-backed shared data store you can collaborate on with other users.
   *
   * Construct one with a store **UUID** that you obtained either by creating a store in
   * Settings → iCloud Shared Data, or from a share someone sent you. Scripts are pure
   * consumers: they read, write, and can share a store, but **cannot create or list**
   * stores — create them in the management page (or ask the assistant), then paste the
   * store UUID into your script.
   *
   * The first time a script touches a given store, the user is asked to grant access for
   * that script + store; denying makes all calls for that store fail. Across users, a person
   * only sees a store after they accept a share for it (CloudKit + Apple ID enforced).
   *
   * Data lives in CloudKit (the owner's private iCloud database) and syncs across
   * participants. Requires the user to be signed in to iCloud.
   * The script must declare the `cloudSharedData` permission.
   *
   * @example
   * const store = new CloudSharedData("3F2504E0-4F89-41D3-9A0C-0305E82C3301")
   * await store.put(new Date().toISOString(), { note: "first tooth" })
   * const all = await store.entries()
   */
  class CloudSharedData {
    /**
     * @param storeId A store UUID created in Settings → iCloud Shared Data, or shared with you.
     */
    constructor(storeId: string)

    /**
     * Write (upsert) an entry. Creates the store on first write (if you own it).
     * @param key Any string key. Re-writing the same key overwrites it (last write wins).
     * @param value Any JSON-serializable value.
     * @param blob Optional binary attachment.
     */
    put(key: string, value: any, blob?: Data): Promise<void>
    /**
     * Read an entry. Returns null if the store or key does not exist.
     */
    get(key: string): Promise<{ value: any; blob: Data | null } | null>
    /**
     * Remove an entry (no-op if it does not exist).
     */
    remove(key: string): Promise<void>
    /**
     * List all entries (binary blobs are not loaded; use `get`).
     */
    entries(): Promise<CloudSharedData.EntryInfo[]>
    /**
     * Overwrite the store's single-file data (independent of entries).
     */
    writeFile(data: Data): Promise<void>
    /**
     * Read the store's single-file data, or null if not set.
     */
    readFile(): Promise<Data | null>
    /**
     * Cheaply check whether the store changed since the last `refresh` call.
     * Returns true on the first call (to prime) and whenever there are remote changes.
     * Poll this and call `entries`/`get` again when it returns true.
     */
    refresh(): Promise<boolean>
    /**
     * Register a callback fired when the store changes remotely (push-driven).
     * Returns a function that unregisters the callback — call it when no longer needed.
     * Inside the callback, call `entries`/`get` to read the latest data.
     */
    onChange(callback: () => void): () => void
    /**
     * Start (or fetch) sharing for the store and return its share info, including a link
     * you can send to invite collaborators. Only the owner can share.
     */
    share(options?: { permission?: "readOnly" | "readWrite" }): Promise<CloudSharedData.ShareInfo>
    /**
     * Present the system collaboration sheet to invite people to the store.
     * Available where a presentation context exists (main app, Share/Translation UI extensions);
     * elsewhere it rejects — use `share` to get a link instead. Only the owner can share.
     */
    presentShareSheet(options?: { permission?: "readOnly" | "readWrite" }): Promise<void>
    /**
     * Get the current share info of the store, or null if it is not shared.
     */
    shareInfo(): Promise<CloudSharedData.ShareInfo | null>
    /**
     * Stop sharing the store. Only the owner can do this.
     */
    stopSharing(): Promise<void>
  }

  namespace CloudSharedData {
    type EntryInfo = {
      /** The entry key. */
      key: string
      /** The decoded JSON value. */
      value: any
      /** Whether this entry has an attached binary blob (fetch it with `get`). */
      hasBlob: boolean
    }
    type ShareInfo = {
      /** The permission granted via the share. */
      permission: "readOnly" | "readWrite"
      /** Display names of the participants (may be empty if unavailable). */
      participants: string[]
      /** A link to the share, or null. Send it to invite collaborators. */
      url: string | null
    }
  }

  /** Browser options fixed when the controller is created. Omitted values use WebKit defaults. */
  interface WebViewConfigurationOptions {
    ephemeral?: boolean
    /** Inline playback also requires the video's playsinline attribute on iPhone. */
    allowsInlineMediaPlayback?: boolean
    mediaTypesRequiringUserActionForPlayback?: "none" | "audio" | "video" | "all"
    allowsAirPlayForMediaPlayback?: boolean
    allowsPictureInPictureMediaPlayback?: boolean
    /** Controls scripts supplied by web content, independently of host evaluateJavaScript calls. */
    allowsContentJavaScript?: boolean
    preferredContentMode?: "recommended" | "mobile" | "desktop"
    /** Allowing window.open does not itself provide a new-window host. */
    javaScriptCanOpenWindowsAutomatically?: boolean
    applicationNameForUserAgent?: string | null
    suppressesIncrementalRendering?: boolean
    ignoresViewportScaleLimits?: boolean
    dataDetectorTypes?: Array<"none" | "all" | "phoneNumber" | "link" | "address" | "calendarEvent" | "trackingNumber" | "flightNumber" | "lookupSuggestion">
    selectionGranularity?: "dynamic" | "character"
  }
  /** Settings that can change without recreating the webpage. */
  interface WebViewSettings {
    /** iOS 17+. Offscreen task scheduling. Omitted values use the current platform default. */
    inactiveSchedulingPolicy: "suspend" | "throttle" | "none"
    customUserAgent: string | null
    allowsBackForwardNavigationGestures: boolean
    allowsLinkPreview: boolean
    isScrollEnabled: boolean
    bounces: boolean
    showsHorizontalScrollIndicator: boolean
    showsVerticalScrollIndicator: boolean
    /** Finite positive scale; 1 is the normal page size. */
    pageZoom: number
    isOpaque: boolean
    isInspectable: boolean
    isFindInteractionEnabled: boolean
    /** Supported SDK color string, or null to restore the system background. Readback uses rgba(r,g,b,a). */
    backgroundColor: string | null
    underPageBackgroundColor: string | null
  }
  interface WebViewControllerOptions extends WebViewConfigurationOptions {
    settings?: Partial<WebViewSettings>
  }
  interface WebViewState {
    url: string | null
    title: string | null
    isLoading: boolean
    estimatedProgress: number
    canNavigateBack: boolean
    canNavigateForward: boolean
    hasOnlySecureContent: boolean
    isDisposed: boolean
    isAttached: boolean
    isPresented: boolean
  }
  type WebViewContentWorld = "page" | { name: string }
  type WebViewNavigationPolicy = "allow" | "cancel" | "download"
  type WebViewJSONValue = null | boolean | number | string | WebViewJSONValue[] | { [key: string]: WebViewJSONValue }
  interface WebViewFrameInfo {
    /** Instance/document scoped token; expires on navigation/commit, process termination, disposal, or after 256 newer frame tokens. */
    id: string
    isMainFrame: boolean
    url: string | null
    securityOrigin: { protocol: string; host: string; port: number }
  }
  interface WebViewNavigationAction {
    navigationId: string | null
    url: string | null
    method: string
    headers: Record<string, string>
    body: Data | null
    timeoutInterval: number
    navigationType: "linkActivated" | "reload" | "backForward" | "formResubmitted" | "formSubmitted" | "other"
    sourceFrame: WebViewFrameInfo
    targetFrame: WebViewFrameInfo | null
    isMainFrame: boolean | null
    /** The public iOS API does not expose a reliable user-gesture flag. */
    isUserInitiated: null
    shouldPerformDownload: boolean
  }
  interface WebViewNavigationResponse {
    navigationId: string | null
    url: string | null
    mimeType: string | null
    expectedContentLength: number
    statusCode: number | null
    headers: Record<string, string>
    isForMainFrame: boolean
    canShowMIMEType: boolean
  }
  interface WebViewRequest {
    url: string
    method?: string
    headers?: Record<string, string>
    body?: Data
    /** Positive seconds; default 60. Headers and body apply to this request, not every subresource. */
    timeoutInterval?: number
    cachePolicy?: "useProtocolCachePolicy" | "reloadIgnoringLocalCacheData" | "returnCacheDataElseLoad" | "returnCacheDataDontLoad" | "reloadRevalidatingCacheData" | "reloadIgnoringLocalAndRemoteCacheData"
  }
  interface WebViewWaitOptions {
    /** Positive seconds; omitted means no waiter timeout. Rejects with code timeout. */
    timeout?: number
    nextNavigation?: boolean
    /** Default false. A waiter timeout normally leaves navigation running. */
    cancelOnTimeout?: boolean
  }
  interface WebViewHistoryItem { id: string; url: string; initialURL: string; title: string | null }
  interface WebViewHistory { backList: WebViewHistoryItem[]; currentItem: WebViewHistoryItem | null; forwardList: WebViewHistoryItem[] }
  type WebViewEventType = "loadStart" | "redirect" | "commit" | "loadFinish" | "loadError" | "stateChange" | "webContentProcessTerminated" | "present" | "dismiss"
  interface WebViewEvent {
    type: WebViewEventType
    navigationId: string | null
    /** Main-document lifecycle events use true; unsupported subframe download errors use false. */
    isMainFrame: boolean
    state: WebViewState
    error?: { code: string; message: string }
  }
  interface WebViewUserScriptOptions {
    source: string
    /** Default documentStart. Applies to future documents. */
    injectionTime?: "documentStart" | "documentEnd"
    /** Default true. */
    forMainFrameOnly?: boolean
    contentWorld?: WebViewContentWorld
  }
  interface WebViewJavaScriptOptions { contentWorld?: WebViewContentWorld; frameId?: string }
  interface WebViewMessageOptions { contentWorld?: WebViewContentWorld; includeFrameInfo?: boolean }
  interface WebViewMessageInfo { frame: WebViewFrameInfo; contentWorld: WebViewContentWorld }
  interface WebViewCapabilities {
    navigationPolicies: Array<"allow" | "cancel">
    /** Download management is not available yet. A download decision cancels and emits an unsupported loadError. */
    downloadPolicy: false
    contentWorlds: boolean
    frameTargeting: boolean
    configurationOptions: Array<keyof WebViewConfigurationOptions>
    runtimeSettings: Array<keyof WebViewSettings>
  }

  /**
   * An object that displays interactive web content, such as for an in-app browser.
   */
  class WebViewController {
    /**
     * Create a new WebViewController.
     * @param options.ephemeral When true, the WebView uses a non-persistent data store so cookies and website data are isolated from the default container and discarded when the controller is released. Useful for sandboxed login flows or clean-slate scraping.
     */
    constructor(options?: WebViewControllerOptions)
    /** Explicit creation options; omitted fields retain platform defaults. Mutating this copy has no effect. */
    readonly configuration: Readonly<WebViewConfigurationOptions>
    /** State snapshots do not create a web view. Use getState for a consistent asynchronous read. */
    readonly url: string | null
    readonly title: string | null
    readonly isLoading: boolean
    readonly estimatedProgress: number
    readonly canNavigateBack: boolean
    readonly canNavigateForward: boolean
    readonly hasOnlySecureContent: boolean
    readonly isDisposed: boolean
    readonly isAttached: boolean
    /** Returns actual settings, creating the underlying web view if needed. */
    getSettings(): Promise<WebViewSettings>
    /** Validates the entire patch before applying it. Invalid values reject with code invalidArgument. */
    setSettings(patch: Partial<WebViewSettings>): Promise<void>
    getState(): Promise<WebViewState>
    /** Supported option names; does not imply that hardware or system permissions are available. */
    getCapabilities(): Promise<WebViewCapabilities>
    /**
     * Decides whether to allow a navigation. This callback does not intercept every subresource request.
     */
    /** Takes precedence over shouldAllowRequest. Exceptions, invalid values and a 60-second timeout cancel. */
    onNavigationAction?: (action: WebViewNavigationAction) => WebViewNavigationPolicy | Promise<WebViewNavigationPolicy>
    /** Default: allow displayable MIME types, cancel others. Download currently reports unsupported. */
    onNavigationResponse?: (response: WebViewNavigationResponse) => WebViewNavigationPolicy | Promise<WebViewNavigationPolicy>
    loadRequest(request: WebViewRequest): Promise<boolean>
    stopLoading(): Promise<void>
    /** Revalidates the current page with the origin; does not promise to bypass every cache. */
    reloadFromOrigin(): Promise<boolean>
    getBackForwardList(): Promise<WebViewHistory>
    goToHistoryItem(id: string): Promise<boolean>
    addEventListener(type: WebViewEventType, listener: (event: WebViewEvent) => void): Promise<void>
    removeEventListener(type: WebViewEventType, listener: (event: WebViewEvent) => void): Promise<void>
    addUserScript(options: WebViewUserScriptOptions): Promise<string>
    /** Removes future injection; cannot undo code already executed. Internal scripts are retained. */
    removeUserScript(id: string): Promise<void>
    removeAllUserScripts(): Promise<void>
    /** Async function body with named JSON arguments. Defaults to the main frame in the page world. */
    callAsyncJavaScript<T = any>(body: string, args?: Record<string, WebViewJSONValue>, options?: WebViewJavaScriptOptions): Promise<T>
    removeScriptMessageHandler(name: string, options?: Pick<WebViewMessageOptions, "contentWorld">): Promise<void>
    /** Compiles WebKit content-blocker JSON and installs it on this instance. Same id replaces atomically on success. */
    addContentRuleList(options: { id: string; rules: string | Array<Record<string, any>> }): Promise<void>
    removeContentRuleList(id: string): Promise<void>
    removeAllContentRuleLists(): Promise<void>
    shouldAllowRequest?: (request: {
      /**
       * The URL of the request.
       */
      url: string
      /**
       * The HTTP request method.
       */
      method: string
      /**
       * The data sent as the message body of a request, such as for an HTTP POST request.
       */
      body?: Data | null
      /**
       * A dictionary containing all of the HTTP header fields for a request.
       */
      headers: Record<string, string>
      /**
       * The timeout interval of the request.
       */
      timeoutInterval: number
      /**
       * The type of action that triggered the navigation.
       */
      navigationType: "linkActivated" | "reload" | "backForward" | "formResubmitted" | "formSubmitted" | "other"
    }) => Promise<boolean>
    /**
     * Load a webpage by a file path, returns a Promise with boolean value indicates that whether the load request is completed.
     * @param path The path of a file that contains web content.
     * @param allowingReadAccessTo The path of a file or directory containing web content that you grant the system permission to read. This path must not be empty. To prevent WebKit from reading any other content, specify the same value as the `path` parameter. To read additional files related to the content file, specify a directory. Default value is the same as the `path` parameter.
     * @returns A Promise with boolean value indicates that whether the load request is completed.
     */
    loadFile(path: string, allowingReadAccessTo?: string): Promise<boolean>
    /**
     * Load a webpage by a URL string, returns a Promise with boolean value indicates that whether the load request is completed.
     * @param url URL string.
     */
    loadURL(url: string): Promise<boolean>
    /**
     * Loads the contents of the specified HTML string and navigates to it. Returns a Promise with boolean value indicates that whether the load request is completed.
     * @param html HTML string.
     * @param baseURL A URL that you use to resolve relative URLs within the document.
     */
    loadHTML(html: string, baseURL?: string): Promise<boolean>
    /**
     * Load a content by the data, you must provide the mimeType, encoding string and baseURL parameters. Returns a Promise with boolean value indicates that whether the load request is completed.
     * @param data The data to use as the contents of the webpage.
     * @param mimeType The MIME type of the information in the data parameter. This parameter must not contain an empty string.
     * @param encoding The data's character encoding name.
     * @param baseURL A URL that you use to resolve relative URLs within the document.
     */
    loadData(data: Data, mimeType: string, encoding: string, baseURL: string): Promise<boolean>
    /**
     * Waits for the first or current navigation. Resolves false on failure, replacement, process termination or disposal. A known terminal result is returned immediately.
     */
    waitForLoad(options?: WebViewWaitOptions): Promise<boolean>
    /**
     * Get current HTML content of the webpage, you must call this method after the website is loaded completed.
     */
    getHTML(): Promise<string | null>
    /**
     * Evaluates the specified JavaScript string.
     * @param javascript JavaScript string.
     * @returns A Promise that resolves with the result of the JavaScript evaluation. If the JavaScript code returns a value, it will be returned as the resolved value of the Promise.
     * @example
     * ```ts
     * const webView = new WebViewController()
     * await webView.loadURL("https://example.com")
     * const title = await webView.evaluateJavaScript("return document.title") // Must use `return` to get the value.
     * console.log(title) // "Example Domain"
     * webView.dispose()
     * ```
     */
    evaluateJavaScript<T = any>(javascript: string): Promise<T>
    /**
     * Installs a message handler that returns a reply to your JavaScript code.
     * @param name The name of the message handler. This parameter must be unique within the user content controller and must not be an empty string.
     * @param handler The message handler, you can return a value for replying the WebView.
     * @returns A Promise that resolves when the message handler is added successfully.
     * @example
     * ```ts
     * let webView = new WebViewController()
     * webView.addScriptMessageHandler("sayHi", (greeting: string) => {
     *   console.log("Receive a message", greeting)
     * 
     *   return "Hello!"
     * })
     * 
     * // ... load the WebView
     * 
     * let result = await webView.evaluateJavaScript("window.webkit.messageHandlers.sayHi.postMessage('Hi!')")
     * console.log(result) // "Hello!"
     * ```
     */
    addScriptMessageHandler<P = any, R = any>(name: string, handler: (params: P, info?: WebViewMessageInfo) => R | Promise<R>, options?: WebViewMessageOptions): Promise<void>
    /**
     * Present the WebView, returns a Promise that is resolved after the WebView is dismissed. If this WebViewController is used for the WebView view, this operation will be failure. And if this controller is presented, it can no longer use for WebView view.
     * @param fullscreen Whether present the WebView in fullscreen. Defaults to false.
     * @param navigationTitle Set the navigation title.
     */
    present(options?: {
      fullscreen?: boolean
      navigationTitle?: string
    }): Promise<void>
    /**
     * Get the custom user agent string of the WebView, returns the custom user agent string or `null` if it is not set.
     */
    getCustomUserAgent(): string | null
    /**
     * Sets the custom user agent. Returns whether the change was accepted; a background caller applies it on the main queue. Await setSettings for application completion.
     * @param userAgent The custom user agent string, or `null` to reset to the default user agent.
     * @returns Whether the change was accepted.
     * @example
     * ```ts
     * const webView = new WebViewController()
     * await webView.setCustomUserAgent("MyCustomUserAgent/1.0")
     * const userAgent = await webView.getCustomUserAgent()
     * console.log(userAgent) // "MyCustomUserAgent/1.0"
     * ```
     */
    setCustomUserAgent(userAgent: string | null): boolean
    /**
     * Check whether there is a valid back item in the back-forward list.
     */
    canGoBack(): boolean
    /**
     * Check whether there is a valid forward item in the back-forward list.
     */
    canGoForward(): boolean
    /**
     * Navigates to the back item in the back-forward list. Returns a boolean value indicates whether go back successfully.
     */
    goBack(): boolean
    /**
     * Navigates to the forward item in the back-forward list. Returns a boolean value indicates whether go forward successfully.
     */
    goForward(): boolean
    /**
     * Reloads the current webpage.
     */
    reload(): void
    /**
     * Take a snapshot of the WebView's currently visible viewport and return it as a `UIImage`. Returns `null` if the WebView is not on screen (e.g. `present()` has not been called and it is not used by a `<WebView>` view), or if the snapshot fails.
     * @param options Optional snapshot configuration.
     * @param options.rect The rectangle (in the WebView's coordinate space, in points) to capture. Defaults to the full visible viewport.
     * @param options.snapshotWidth The width (in points) of the resulting image. The height is scaled proportionally. Defaults to the WebView's width.
     * @param options.afterScreenUpdates Whether to take the snapshot after pending screen updates have been applied. Defaults to `true`.
     */
    takeSnapshot(options?: {
      rect?: { x: number, y: number, width: number, height: number }
      snapshotWidth?: number
      afterScreenUpdates?: boolean
    }): Promise<UIImage | null>
    /**
     * Get all cookies currently stored in the WebView's data store, including `HttpOnly` cookies that are not exposed to `document.cookie`.
     */
    getAllCookies(): Promise<Cookie[]>
    /**
     * Get cookies that would be sent with a request to the given URL. Matching follows the standard domain + path rules used by `WKWebView`.
     * @param url The URL used to match cookies by domain and path.
     */
    getCookies(url: string): Promise<Cookie[]>
    /**
     * Set (or overwrite) a cookie in the WebView's data store. You can call this before `loadURL` to pre-seed a session cookie for authenticated pages.
     * @param cookie The cookie to store. `name`, `value` and `domain` are required; `path` defaults to `"/"`. When `isSessionOnly` is true or `expiresDate` is omitted, the cookie is treated as a session cookie.
     * @returns A Promise that resolves with `true` when the cookie is accepted, or `false` if the input is invalid.
     * @example
     * ```ts
     * const webView = new WebViewController()
     * await webView.setCookie({
     *   name: "session",
     *   value: "abc123",
     *   domain: "example.com",
     *   path: "/",
     *   isSecure: true,
     *   isHTTPOnly: true,
     *   isSessionOnly: false,
     *   expiresDate: new Date(Date.now() + 86400_000),
     * })
     * await webView.loadURL("https://example.com/dashboard")
     * ```
     */
    setCookie(cookie: Cookie): Promise<boolean>
    /**
     * Delete cookies matched by `name`, and optionally scoped by `domain` and `path`. You can pass a full `Cookie` object returned by `getAllCookies` / `getCookies` to delete that exact cookie, or pass a partial descriptor to delete every cookie that matches.
     * @returns A Promise that resolves with `true` when one or more cookies are removed, or `false` when nothing matched.
     */
    deleteCookie(cookie: { name: string, domain?: string, path?: string }): Promise<boolean>
    /**
     * Remove every cookie from the WebView's cookie store. Other website data (cache, local storage, etc.) is left untouched.
     */
    clearAllCookies(): Promise<void>
    /**
     * Dismiss the WebView, if the WebView is not presented, do nothing. You can presented the WebView again before it was disposed.
     */
    dismiss(): void
    /**
     * Dispose the WebView controller. If the WebView is presented, it will be dismissed. You must call this method manually to avoid memory leaks.
     */
    dispose(): void
  }

  /**
   * A lightweight scraper service.
   */
  namespace WebScraper {

    type WaitOptions =
      | "domComplete"
      | "networkIdle"
      | {
        mode: "domComplete"
      }
      | {
        mode: "networkIdle"
        idleSeconds?: number
      }
      | {
        mode: "selector"
        selector: string
      }

    type Error = {
      code: string
      message: string
    }

    type Timing = {
      totalMs: number
    }

    type Result<T = any> = {
      ok: boolean
      taskId: string
      url?: string
      html?: string
      data?: T
      error?: Error
      timing?: Timing
    }

    /**
     * Load a URL and return the final HTML.
     */
    function load(options: {
      url: string
      wait?: WaitOptions
      timeout?: number
      taskId?: string
    }): Promise<Result<string>>

    /**
     * Load a URL, optionally run extractScript in page context, and return html + extracted data.
     */
    function scrape<T = any>(options: {
      url: string
      wait?: WaitOptions
      timeout?: number
      extractScript?: string
      taskId?: string
    }): Promise<Result<T>>

    /**
     * Evaluate JavaScript and return the result.
     */
    function eval<T = any>(options: {
      url: string
      script: string
      wait?: WaitOptions
      timeout?: number
      taskId?: string
    }): Promise<Result<T>>

    /**
     * Cancel a running task by taskId.
     */
    function cancel(taskId: string): Promise<boolean>
  }

  /**
   * The frequency for recurrence rules.
   */
  type RecurrenceFrequency = "daily" | "weekly" | "monthly" | "yearly"

  /**
   * The day of the week.
   */
  type RecurrenceWeekday =
    | "sunday"
    | "monday"
    | "tuesday"
    | "wednesday"
    | "thursday"
    | "friday"
    | "saturday"


  /**
   * The type that represents the day of the week.
   */
  type RecurrenceDayOfWeek = RecurrenceWeekday | {
    weekday: RecurrenceWeekday
    weekNumber: number
  }

  /**
   * A class that defines the end of a recurrence rule.
   */
  class RecurrenceEnd {
    private constructor()
    /**
     *  The date when the recurrence ends. If the recurrence ends by count, this value is `null`.
     */
    readonly endDate: Date | null
    /**
     *  The maximum number of occurrences for the recurrence rule. If the recurrence ends by date, this value is `0`.
     */
    readonly occurrenceCount: number
    /**
     * Initializes and returns a count-based recurrence end with a given maximum occurrence count.
     */
    static fromCount(count: number): RecurrenceEnd
    /**
     * Initializes and returns a date-based recurrence end with a given end date.
     */
    static fromDate(date: Date): RecurrenceEnd
  }

  /**
   * A class that describes the pattern for a recurring event.
   */
  class RecurrenceRule {
    private constructor()
    /**
     * The identifier for the recurrence rule’s calendar.
     */
    readonly identifier: string
    /**
     * Indicates when the recurrence rule ends.
     */
    readonly recurrenceEnd?: RecurrenceEnd
    /**
     * The frequency of the recurrence rule.
     */
    readonly frequency: RecurrenceFrequency
    /**
     * Specifies how often the recurrence rule repeats over the unit of time indicated by its frequency.
     */
    readonly interval: number
    /**
     * Indicates which day of the week the recurrence rule treats as the first day of the week.
     */
    readonly firstDayOfTheWeek: number

    /**
     * The days of the week associated with the recurrence rule, as an array of `RecurrenceDayOfWeek` objects.
     */
    readonly daysOfTheWeek?: RecurrenceDayOfWeek[]

    /**
     * The days of the month associated with the recurrence rule, as an array of numbers.
     */
    readonly daysOfTheMonth?: number[]

    /**
     * The days of the year associated with the recurrence rule, as an array of numbers.
     */
    readonly daysOfTheYear?: number[]

    /**
     * The weeks of the year associated with the recurrence rule, as an array of numbers.
     */
    readonly weeksOfTheYear?: number[]

    /**
     * The months of the year associated with the recurrence rule, as an array of numbers.
     */
    readonly monthsOfTheYear?: number[]

    /**
     * An array of ordinal numbers that filters which recurrences to include in the recurrence rule’s frequency.
     */
    readonly setPositions?: number[]

    /**
     * Create a RecurrenceRule instance from sepcified options.
     */
    static create(options: {
      /**
       * The frequency of the recurrence rule. Can be daily, weekly, monthly, or yearly.
       */
      frequency: RecurrenceFrequency
      /**
       * The interval between instances of this recurrence. For example, a weekly recurrence rule with an interval of 2 occurs every other week. Must be greater than 0.
       */
      interval: number
      /**
       * The days of the week that the event occurs, as an array of `RecurrenceDayOfWeek` objects.
       */
      daysOfTheWeek?: RecurrenceDayOfWeek[]
      /**
       * The days of the month that the event occurs, as an array of numbers. Values can be from 1 to 31 and from -1 to -31. This parameter is only valid for recurrence rules of type `monthly`.
       */
      daysOfTheMonth?: number[]
      /**
       * The months of the year that the event occurs, as an array of numbers. Values can be from 1 to 12. This parameter is only valid for recurrence rules of type `yearly`.
       */
      monthsOfTheYear?: number[]
      /**
       * The weeks of the year that the event occurs, as an array of numbers. Values can be from 1 to 53 and from -1 to -53. This parameter is only valid for recurrence rules of type `yearly`.
       */
      weeksOfTheYear?: number[]
      /**
       * The days of the year that the event occurs, as an array of numbers. Values can be from 1 to 366 and from -1 to -366. This parameter is only valid for recurrence rules of type `yearly`.
       */
      daysOfTheYear?: number[]
      /**
       * An array of ordinal numbers that filters which recurrences to include in the recurrence rule’s frequency. 
       * 
       * For example, a yearly recurrence rule that has a `daysOfTheWeek` value that specifies Monday through Friday, and a setPositions array containing 2 and -1, occurs only on the second weekday and last weekday of every year. Values can be from 1 to 366 and from -1 to -366.
       * 
       * Negative values indicate counting backwards from the end of the recurrence rule’s frequency (week, month, or year).
       */
      setPositions?: number[]
      /**
       * The end of the recurrence rule.
       */
      end?: RecurrenceEnd
    }): RecurrenceRule | null
  }

  /**
   * Possible calendar types.
   */
  type CalendarType =
    | "birthday"
    | "calDAV"
    | "exchange"
    | "local"
    | "subscription"

  /**
   * The type of calendar source object.
   */
  type CalendarSourceType =
    | "birthdays"
    | "calDAV"
    | "exchange"
    | "local"
    | "mobileMe"
    | "subscribed"

  /**
   * A type indicating the event availability settings that the calendar can support.
   */
  type CalendarEventAvailability =
    | "busy"
    | "free"
    | "tentative"
    | "unavailable"

  type CalendarEntityType =
    | "event"
    | "reminder"

  class CalendarSource {
    private constructor()
    /**
     * The source type representing the account to which this calendar belongs.
     */
    readonly type: CalendarSourceType
    /**
     * The source identifier.
     */
    readonly identifier: string
    /**
     * The source title.
     */
    readonly title: string
    /**
     * Get the calendars that belong to this source.
     * @param entityType The entity type that this source may support.
     * @returns A promise that resolves to an array of calendars that belong to this source.
     */
    getCalendars(entityType: CalendarEntityType): Promise<Calendar[]>
  }
  /**
   * The `Calendar` API allows you to interact with iOS calendars, enabling operations like retrieving default calendars, creating custom calendars, and managing calendar settings and events.
   */
  class Calendar {
    private constructor()
    /**
     * A unique identifier for the calendar.
     */
    readonly identifier: string
    /**
     * The calendar’s title.
     */
    title: string
    /**
     * The calendar’s color.
     */
    color: Color
    /**
     * The calendar’s type.
     */
    readonly type: CalendarType

    /**
     * The calendar’s source.
     */
    readonly source: CalendarSource
    /**
     * The entity types this calendar can contain, `event` or `reminder`.
     */
    readonly allowedEntityTypes: CalendarEntityType
    /**
     * Whether this calendar is for events.
     */
    readonly isForEvents: boolean
    /**
     * Whether this calendar is for reminders.
     */
    readonly isForReminders: boolean
    /**
     * A Boolean value that indicates whether you can add, edit, and delete items in the calendar.
     */
    readonly allowsContentModifications: boolean
    /**
     * A Boolean value indicating whether the calendar is a subscribed calendar.
     */
    readonly isSubscribed: boolean
    /**
     * The event availability settings supported by this calendar.
     */
    readonly supportedEventAvailabilities: CalendarEventAvailability
    /**
     * Remove the calendar.
     */
    remove(): Promise<void>
    /**
     * Save the calendar.
     */
    save(): Promise<void>
    /**
     * Get calendar accounts.
     */
    static getSources(): CalendarSource[]
    /**
     * Get the calendar that events are added to by default, as specified by user settings.
     */
    static defaultForEvents(): Promise<Calendar | null>
    /**
     * Identifies the default calendar for adding reminders to, as specified by user settings.
     */
    static defaultForReminders(): Promise<Calendar | null>
    /**
     * Identifies the calendars that support events.
     */
    static forEvents(): Promise<Calendar[]>
    /**
     * Identifies the calendars that support reminders.
     */
    static forReminders(): Promise<Calendar[]>
    /**
     * Create a Calendar by specified options.
     * `sourceIdentifier` and `sourceType` are optional, if you don't provide them, the calendar will be created in the default source.
     * @param options The options for creating a calendar.
     * @param options.title The calendar’s title.
     * @param options.entityType The entity type that this calendar may support.
     * @param options.sourceIdentifier The source identifier representing the account to which this calendar belongs.
     * @param options.sourceType The source type representing the account to which this calendar belongs.
     * @param options.color The calendar’s color.
     * @returns A promise that resolves to the created calendar.
     */
    static create(options: {
      title: string
      entityType: CalendarEntityType
      sourceIdentifier?: string
      sourceType?: CalendarSourceType
      color?: Color
    }): Promise<Calendar>
    /**
     * Present a calendar chooser view.
     * @param allowMultipleSelection Defaults to false.
     */
    static presentChooser(allowMultipleSelection?: boolean): Promise<Calendar[]>
  }

  /**
   * The `Reminder` API allows you to create, edit, and manage reminders in a calendar. This includes setting titles, due dates, priorities, and recurrence rules.
   */
  class Reminder {
    constructor()
    /**
     * A unique identifier for the reminder.
     */
    readonly identifier: string
    /**
     * The calendar for the reminder. The calendar can be null if the reminder is not associated with a calendarm, but you must do not set the calendar to null.
     */
    calendar: Calendar | null
    /**
     * The title of the reminder.
     */
    title: string
    /**
     * The notes of the reminder.
     */
    notes: string | null
    /**
     * A Boolean value determining whether or not the reminder is marked completed.
     * Setting this property to true will set `completionDate` to the current date; setting this property to false will set `completionDate` to null.
     * 
     * Special Considerations: 
     * If the reminder was completed using a different client, you may encounter the case where this property is true, but `completionDate` is null.
     */
    isCompleted: boolean
    /**
     * The reminder's priority.
     */
    priority: number
    /**
     * The date on which the reminder was completed. Setting this property to a date will set `isCompleted` to true; setting this property to null will set completed to false.
     */
    completionDate: Date | null
    /**
     * The date components for the reminder's due date.
     */
    dueDateComponents: DateComponents | null
    /**
     * The date by which the reminder should be completed.
     * @deprecated
     * Use `dueDateComponents` instead, you can use `dueDateComponents?.date` to get the date value.
     */
    dueDate: Date | null
    /**
     * Whether the `dueDate` includes a time.
     * 
     * When this is true, assignments to the dueDate property will include a time, when this is false, the time component of the date will be ignored. Defaults to true.
     * @deprecated
     * Use `dueDateComponents` instead, you can use `dueDateComponents?.hour != null && dueDateComponents?.minute != null` to get the value.
     */
    dueDateIncludesTime: boolean
    /**
     * The recurrence rules for the reminder.
     */
    recurrenceRules: RecurrenceRule[] | null
    alarms: EventAlarm[] | null
    /**
     * The attendees associated with the event, as an array of `EventParticipant` objects.
     */
    readonly attendees: EventParticipant[] | null

    readonly hasAlarm: boolean
    readonly hasNotes: boolean
    /**
     * Returns whether this object or any of the objects it contains has uncommitted changes.
     */
    readonly hasChanges: boolean
    readonly hasAttendees: boolean
    /**
     * A Boolean value that indicates whether the reminder has recurrence rules.
     */
    readonly hasRecurrenceRules: boolean
    addAlarm(alarm: EventAlarm): void

    removAlarm(alarm: EventAlarm): void

    /**
     * Adds a recurrence rule to the recurrence rule array.
     */
    addRecurrenceRule(rule: RecurrenceRule): void
    /**
     * Removes a recurrence rule from the recurrence rule array.
     */
    removeRecurrenceRule(rule: RecurrenceRule): void
    /**
     * Removes the reminder from the calendar.
     */
    remove(): Promise<void>
    /**
     * Saves changes to a reminder.
     */
    save(): Promise<void>
    /**
     * Get a reminder by its identifier.
     */
    static get(identifier: string): Promise<Reminder | null>
    /**
     * Get all reminders. 
     */
    static getAll(calenders?: Calendar[]): Promise<Reminder[]>
    /**
     * Get all incompelte reminders. If you provide `startDate` and `endDate`, it will return reminders within the specified range, but it will not expand the recurrence rules, so it will only return reminders that are not completed and have a due date within the specified range.
     */
    static getIncompletes(options?: {
      /**
       * The start date of the range of reminders fetched, or null for all incomplete reminders before endDate.
       */
      startDate?: Date
      /**
       * The end date of the range of reminders fetched, or null for all incomplete reminders after startDate.
       */
      endDate?: Date
      /**
       * An array of calendars to search.
       */
      calendars?: Calendar[]
    }): Promise<Reminder[]>
    /**
     * Get all completed reminders.
     */
    static getCompleteds(options?: {
      /**
       * The start date of the range of reminders fetched, or null for all completed reminders before endDate.
       */
      startDate?: Date
      /**
       * The end date of the range of reminders fetched, or null for all completed reminders after startDate.
       */
      endDate?: Date
      /**
       * An array of calendars to search.
       */
      calendars?: Calendar[]
    }): Promise<Reminder[]>
  }

  /**
   * A object that represents person, group, or room invited to a calendar event.
   */
  type EventParticipant = {
    /**
     * A Boolean value indicating whether this participant represents the owner of this account.
     */
    isCurrentUser: boolean
    /**
     * The participant’s name.
     */
    name?: string
    /**
     * The participant’s role in the event.
     */
    role: ParticipantRole
    /**
     * The participant’s type.
     */
    type: ParticipantType
    /**
     * The participant’s attendance status.
     */
    status: ParticipantStatus
  }

  /**
   * The participant’s role for an event.
   */
  type ParticipantRole =
    | "chair"
    | "nonParticipant"
    | "optional"
    | "required"
    | "unknown"

  /**
   * The type of participant.
   */
  type ParticipantType =
    | "group"
    | "person"
    | "resource"
    | "room"
    | "unknown"

  /**
   * The participant’s attendance status for an event.
   */
  type ParticipantStatus =
    | "unknown"
    | "pending"
    | "accepted"
    | "declined"
    | "tentative"
    | "delegated"
    | "completed"
    | "inProcess"

  /**
   * The action taken by the user after editing an event.
   */
  type EventEditViewAction = "deleted" | "saved" | "canceled"

  enum AlarmProximity {
    none = 0,
    enter = 1,
    leave = 2
  }

  enum EventAvailability {
    notSupported = -1,
    busy = 0,
    free = 1,
    tentative = 2,
    unavailable = 3,
  }

  /**
   * An object that specifies a geofence to activate the alarm of a calendar item.
   */
  type EventStructuredLocation = {
    /**
     * The title of the location.
     */
    title: string | null
    geoLocation: LocationInfo | null
    /**
     * A minimum distance from the core location that would trigger the alarm or reminder.
     */
    radius: number
  }

  class EventAlarm {
    private constructor()
    /**
     * Creates and returns an alarm with an absolute date.
     */
    static fromAbsoluteDate(date: Date): EventAlarm
    /**
     * Creates and returns an alarm with a relative offset.
     * @param offset The offset from the start of an event, at which the alarm fires. 
     */
    static fromRelativeOffset(offset: DurationInSeconds): EventAlarm

    /**
     * If you set this property for a relative offset alarm, it loses the relative offset and becomes an absolute alarm.
     */
    absoluteDate: Date | null
    /**
     * The offset from the start of an event, at which the alarm fires.
     * If you set this value for an absolute alarm, it loses its absolute date and becomes a relative offset alarm.
     */
    relativeOffset: number
    /**
     * This property is used in conjunction with `proximity` to perform geofence-based triggering of reminders.
     */
    structuredLocation: EventStructuredLocation | null
    /**
     * A value indicating how a location-based alarm is triggered.
     * Alarms can be set to trigger when entering or exiting a location specified by structuredLocation. By default, alarms are not affected by location.
     */
    proximity: AlarmProximity
  }

  /**
   * The `CalendarEvent` API enables you to create and manage events in iOS calendars, with properties like title, location, dates, attendees, and recurrence.
   */
  class CalendarEvent {
    constructor()
    /**
     * The event identifier, or an empty string when EventKit has not assigned one (for example, before saving).
     * An empty string cannot be used to look up an event. Read this property again after saving.
     * The identifier may change when the event moves to another calendar or is synced.
     */
    readonly identifier: string
    readonly creationDate: Date | null
    readonly lastModifiedDate: Date | null
    /**
     * The calendar for the event. This property cannot be set to null.
     * If you want to remove the event from the calendar, use the `remove` method.
     */
    calendar: Calendar | null
    /**
     * The title for the event.
     */
    title: string
    /**
     * The notes for the event.
     */
    notes: string | null
    /**
     * The URL string for the event.
     */
    url: string | null
    /**
     * A Boolean value that indicates whether the event is an all-day event.
     */
    isAllDay: boolean
    /**
     * The original occurrence date of an event if it is part of a recurring series.
     */
    readonly occurrenceDate: Date
    /**
     * The start date of the event.
     */
    startDate: Date
    /**
     * The end date for the event.
     */
    endDate: Date
    /**
     * The location associated with the calendar item.
     */
    location: string | null
    /**
     * The time zone for the 
     */
    timeZone: string | null
    /**
     * This setting is used by CalDAV and Exchange servers to indicate how the event should be treated for scheduling purposes.
If the event’s calendar does not support availability settings, this property’s value is EventAvailability.notSupported.
     */
    availability: EventAvailability
    /**
     * A Boolean value that indicates whether an event is a detached instance of a repeating event.
     */
    readonly isDetached: boolean
    readonly hasAlarm: boolean
    readonly hasNotes: boolean
    /**
     * Returns whether this object or any of the objects it contains has uncommitted changes.
     */
    readonly hasChanges: boolean
    readonly hasAttendees: boolean
    /**
     * The attendees associated with the event, as an array of `EventParticipant` objects.
     */
    readonly attendees: EventParticipant[] | null
    readonly organizer: EventParticipant | null
    /**
     * The alarms associated with the calendar item, as an array of EventAlarm objects.
     */
    alarms: EventAlarm[] | null
    /**
     * The recurrence rules for the event.
     */
    recurrenceRules: RecurrenceRule[] | null
    /**
     * The event’s location with a potential geocoordinate.
     */
    structuredLocation: EventStructuredLocation | null
    /**
     * A Boolean value that indicates whether the event has recurrence rules.
     */
    readonly hasRecurrenceRules: boolean

    addAlarm(alarm: EventAlarm): void

    removAlarm(alarm: EventAlarm): void
    /**
     * Adds a recurrence rule to the recurrence rule array.
     */
    addRecurrenceRule(rule: RecurrenceRule): void
    /**
     * Removes a recurrence rule from the recurrence rule array.
     */
    removeRecurrenceRule(rule: RecurrenceRule): void
    /**
     * Removes an event or recurring events from the calendar.
     */
    remove(): Promise<void>
    /**
     * Saves an event or recurring events to the calendar.
     */
    save(): Promise<void>
    /**
     * Present a edit view for editing the calendar event. Returns a promise provides the edit view action when fulfilled.
     */
    presentEditView(): Promise<EventEditViewAction>
    /**
     * Get a calendar event by its identifier.
     */
    static get(identifier: string): Promise<CalendarEvent | null>
    /**
     * To identify events that occur within a given date range and calendars.
     * @param startDate The start date of the range of events fetched.
     * @param endDate The end date of the range of events fetched.
     * @param calendars An array of calendars to search, or null to search all calendars.
     */
    static getAll(startDate: Date, endDate: Date, calendars?: Calendar[]): Promise<CalendarEvent[]>
    /**
     * Present a view for creating new calendar event. Returns a promise provides the saved calendar event when fulfilled.
     */
    static presentCreateView(): Promise<CalendarEvent | null>
  }

  /**
   * The WebSocket object provides the API for creating and managing a WebSocket connection to a server, as well as for sending and receiving data on the connection.
   */
  class WebSocket {
    /**
     * The WebSocket() constructor returns a new WebSocket object and immediately attempts to establish a connection to the specified WebSocket URL.
     */
    constructor(url: string)
    readonly url: string
    onopen?: () => void
    onerror?: (error: Error) => void
    onmessage?: (message: string | Data) => void
    onclose?: (reason?: string) => void
    /**
     * Enqueues the specified data to be transmitted to the server over the WebSocket connection.
     */
    send(message: string | Data): void
    /**
     * Closes the WebSocket connection or connection attempt, if any. If the connection is already CLOSED, this method does nothing.
     * @param code An integer [WebSocket connection close code](https://www.rfc-editor.org/rfc/rfc6455.html#section-7.4.1) value indicating a reason for closure.
     * @param reason A string providing a custom [WebSocket connection close reason](https://www.rfc-editor.org/rfc/rfc6455.html#section-7.1.6) (a concise human-readable prose explanation for the closure). The value must be no longer than 123 bytes (encoded in UTF-8).
     */
    close(code?: 1000 | 1001 | 1002 | 1003, reason?: string): void
    addEventListener(event: "open", listener: () => void): void
    addEventListener(event: "error", listener: (error: Error) => void): void
    addEventListener(event: "message", listener: (message: string | Data) => void): void
    addEventListener(event: "close", listener: (reason?: string) => void): void
    removeEventListener(event: "open", listener: () => void): void
    removeEventListener(event: "error", listener: (error: Error) => void): void
    removeEventListener(event: "message", listener: (message: string | Data) => void): void
    removeEventListener(event: "close", listener: (reason?: string) => void): void
  }

  type DurationInSeconds = number

  /**
   * The shared audio session instance.
   * An audio session acts as an intermediary between your app and the operating system — and, in turn, the underlying audio hardware.
   */
  /** Media routing in the foreground main App; globals are provided by the native host. */
  type ExternalDisplayState = "waiting" | "presenting" | "suspended" | "disposed"
  namespace ExternalDisplay {
    /** Registers external-display content for a visible UI owned by this main App script.
     * Resolves without waiting for a display. A competing owner rejects. User connects AirPlay
     * mirroring or a physical display through the system; this does not select receivers.
     */
    function createPresentation(): Promise<ExternalDisplayPresentation>
  }
  interface ExternalDisplayPresentation {
    readonly state: ExternalDisplayState
    /** Actual connected scene geometry in points; null while disconnected. */
    readonly displayInfo: { width: number, height: number, scale: number } | null
    /** Changes only; subscribe before reading state for the initial value. */
    onStateChanged: ((state: ExternalDisplayState) => void) | null
    /** Single-frame images only, at most 4096 by 4096 pixels. Does not prove receiver output. */
    setImage(image: UIImage, options?: { contentMode?: "fit" | "fill", backgroundColor?: string }): Promise<void>
    /** Replaces content with black; retains the presentation and ownership. */
    clear(): Promise<void>
    /** Terminal and idempotent. Releases the registration, image/window and callbacks. */
    dispose(): void
  }

  namespace AirPlay {
    /** Shows a panel containing the native AirPlay button. Tap it to open the system menu.
     * Resolves when the panel closes, not when routing or playback succeeds.
     * Rejects in unsupported environments, without a foreground host, or while another panel is open.
     * Does not change the shared audio configuration or start playback.
     */
    function presentRoutePicker(options?: { prioritizesVideoDevices?: boolean }): Promise<void>
  }

  /** Reports additional playback routes, not a list of AirPlay devices. Main App only. */
  class AVRouteDetector {
    constructor()
    /** Defaults to false. Detection consumes power; disable it when no longer needed.
     * Enabling requires a foreground App script. Stops when the App leaves the foreground.
     */
    isRouteDetectionEnabled: boolean
    /** False while disabled; does not prove that no receiver is nearby. */
    readonly multipleRoutesDetected: boolean
    /** Changes only; read the property after installing the callback for the initial state. */
    onMultipleRoutesDetectedChanged: ((detected: boolean) => void) | null
    /** Stops detection and releases observers and callbacks. Idempotent; the handle cannot be reused. */
    dispose(): void
  }

  type AudioSessionRouteSharingPolicy = "default" | "longFormAudio" | "longFormVideo" | "independent" | "unknown"

  namespace SharedAudioSession {
    /** Current process-wide policy. independent is system-managed. Main App only. */
    const routeSharingPolicy: Promise<AudioSessionRouteSharingPolicy>
    /** Sets category, mode, policy and options together without activating the session.
     * Defaults: mode=default, routeSharingPolicy=default, options=[]. Affects all scripts in this process.
     * Long-form policies require playback and default/moviePlayback/spokenAudio, with no options.
     * Explicit allowAirPlay requires playAndRecord; playback enables it implicitly.
     * Main App script context only. Invalid values reject with TypeError.
     */
    function configure(options: {
      category: AudioSessionCategory
      mode?: AudioSessionMode
      routeSharingPolicy?: "default" | "longFormAudio" | "longFormVideo"
      options?: AudioSessionCategoryOptions[]
    }): Promise<void>
    /** Prepares long-form video routing. The system may prompt when longFormVideo is configured.
     * Requires a foreground main App script. This does not guarantee media delivery.
     */
    function prepareRouteSelectionForPlayback(): Promise<{
      shouldStartPlayback: boolean
      routeSelection: "none" | "local" | "external" | "unknown"
    }>



    type AudioSessionSetActiveOptions = "notifyOthersOnDeactivation"

    /**
     * The systemwide output volume set by the user.
     */
    const outputVolume: number

    /**
     * Get session category.
     * An audio session category defines a set of audio behaviors for your app. The default category assigned to an audio session is soloAmbient.
     */
    const category: Promise<AudioSessionCategory>
    /**
     * The set of options associated with the current audio session category.
     * You use category options to tailor the behavior of the active audio session category. See `AudioSessionCategoryOptions` for the supported values.
     */
    const categoryOptions: Promise<AudioSessionCategoryOptions[]>
    /**
     * The current audio session’s mode.
     * The audio session mode, together with the audio session category, indicates to the system how you intend to use audio in your app. You can use a mode to configure the audio system for specific use cases such as video recording, voice or video chat, or audio analysis.
     * `AudioSessionMode` discusses the values available for this property. The default value is `default`.
     */
    const mode: Promise<AudioSessionMode>
    /**
     * The preferred sample rate, in hertz.
     */
    const preferredSampleRate: Promise<number>
    /**
     * This property returns true if any other audio is playing, including audio from an app using the ambient category. Most apps should instead use the `secondaryAudioShouldBeSilencedHint` property, because it’s more restrictive when considering whether primary audio from another app is playing.
     */
    const isOtherAudioPlaying: Promise<boolean>
    /**
     * A Boolean value that indicates whether another app, with a nonmixable audio session, is playing audio.
     * Use this property as a hint to silence audio that’s secondary to the functionality of the app. For example, in a game that uses the ambient category, you can use this property to mute the soundtrack while leaving sound effects unmuted.
     */
    const secondaryAudioShouldBeSilencedHint: Promise<boolean>
    /**
     * A Boolean value that indicates a preference for not interrupting the session with system alerts.
     */
    const prefersNoInterruptionsFromSystemAlerts: Promise<boolean>
    /**
     * Not every device supports every audio session category. For instance, the record category isn’t available on a device that doesn’t support audio input.
     * Query this property to determine if the category you’d like to use is available on the current device.
     */
    const availableCategories: Promise<AudioSessionCategory[]>
    /**
     * Not every device supports every audio session mode. For example, the videoRecording mode isn’t available on a device that doesn’t support video recording.
     * Query this property to determine if the mode you’d like to use is available on the current device.
     */
    const availableModes: Promise<AudioSessionMode[]>
    /**
     * A boolean value that indicates whether system sounds and haptics play while recording from audio input.
     */
    const allowHapticsAndSystemSoundsDuringRecording: Promise<boolean>
    /**
     * Activates or deactivates the shared audio session.
     * @param active A Boolean value that indicates whether to activate or deactivate the audio session.
     * @param options An array of additional options for handling audio.
     *  - `notifyOthersOnDeactivation`: An option that indicates whether to notify other audio sessions when the audio session is deactivated.
     * @returns A promise that resolves when the audio session is activated or deactivated.
     */
    function setActive(active: boolean, options?: AudioSessionSetActiveOptions[]): Promise<void>
    /**
     * Sets the audio session’s category with the specified options.
     * @param category The category to apply to the audio session.
     * @param options A mask of additional options for handling audio.
     */
    function setCategory(category: AudioSessionCategory, options: AudioSessionCategoryOptions[]): Promise<void>
    /**
     * Sets the audio session’s mode.
     */
    function setMode(mode: AudioSessionMode): Promise<void>
    /**
     * Sets the preferred sample rate for audio input and output.
     * @param sampleRate The hardware sample rate to use. The available range is device dependent and is typically from 8000 through 48000 hertz.
     */
    function setPreferredSampleRate(sampleRate: number): Promise<void>
    /**
     * The listener is called when an audio interruption occurs.
     */
    function addInterruptionListener(listener: AudioSessionInterruptionListener): void
    function removeInterruptionListener(listener: AudioSessionInterruptionListener): void
    /**
     * Sets a boolean value that indicates whether system sounds and haptics play while recording from audio input.
     */
    function setAllowHapticsAndSystemSoundsDuringRecording(value: boolean): Promise<void>
    /**
     * Sets the preference for not interrupting the audio session with system alerts.
     */
    function setPrefersNoInterruptionsFromSystemAlerts(valiue: boolean): Promise<void>

    type AudioSessionOutputVolumeListener = (newValue: number, oldValue: number) => void

    /**
     * Adds a listener that is called when the output volume changes.
     * @param listener The listener is called when the output volume changes.
     */
    function addOutputVolumeListener(listener: AudioSessionOutputVolumeListener): void
    /**
     * Removes a listener that is called when the output volume changes.
     * @param listener The listener is called when the output volume changes.
     */
    function removeOutputVolumeListener(listener: AudioSessionOutputVolumeListener): void

    /**
     * The audio input ports that are currently available for use with the audio session.
     * Bluetooth/USB/headset microphones only appear when the active category options allow them
     * (e.g. `allowBluetoothHFP`).
     */
    const availableInputs: Promise<AudioSessionPort[]>
    /**
     * The current audio route, including selected input and output ports.
     */
    const currentRoute: Promise<AudioRouteDescription>
    /**
     * Whether the in-process "prefer built-in mic" switch is currently enabled.
     * See `setPrefersBuiltInMicWhenAvailable` for details.
     */
    const prefersBuiltInMicWhenAvailable: Promise<boolean>
    /**
     * Sets the preferred input port for the audio session. Pass `null` to clear the preference.
     *
     * Must be called after `setActive(true)`. Calling it on an inactive session rejects with
     * `Cannot setPreferredInput before setActive(true).`.
     *
     * The argument is matched against `availableInputs` first by `uid`, then by `portType`.
     * If the port is not currently in `availableInputs`, the call rejects.
     *
     * @param input An audio port previously obtained from `availableInputs`, or `null` to clear.
     */
    function setPreferredInput(input: AudioSessionPort | null): Promise<void>
    /**
     * Forces the audio session to route its output to the device speaker, or removes that override.
     * Independent from input selection; use together with `setPreferredInput` to fully separate I/O.
     *
     * @param port `'speaker'` to force the device speaker, `'none'` to drop the override.
     */
    function overrideOutputAudioPort(port: 'speaker' | 'none'): Promise<void>
    /**
     * Enables or disables the in-process "prefer built-in mic" switch. When enabled, the SDK
     * monitors audio route changes and steers the input back to `builtInMic` whenever it becomes
     * available, regardless of whether a Bluetooth, headset, USB, or other microphone is also
     * connected. The output route is left untouched, which lets you keep wireless headphones for
     * playback while using the device microphone for input.
     *
     * The switch lives in the current process only and is not persisted across launches. It
     * affects every script running in the host app while the host process is alive. Manual
     * `setPreferredInput` calls (route change reason `override`) are not overwritten by the switch.
     *
     * Enabling the switch immediately attempts to apply the preference once, without waiting for
     * the next route change.
     *
     * @param enabled `true` to enable the switch, `false` to disable it.
     */
    function setPrefersBuiltInMicWhenAvailable(enabled: boolean): Promise<void>
    /**
     * Adds a listener that is called when the audio route changes.
     * @param listener The listener is called with the change reason and the new route.
     */
    function addRouteChangeListener(listener: AudioRouteChangeListener): void
    /**
     * Removes a previously registered route change listener.
     */
    function removeRouteChangeListener(listener: AudioRouteChangeListener): void
  }
  /**
  * The type of an audio interruption.
  *  - `began`: A type that indicates that the operating system began interrupting the audio session.
  *  - `ended`: A type that indicates that the operating system ended interrupting the audio session.
  */
  type AudioSessionInterruptionType = 'began' | 'ended' | 'unknown'
  type AudioSessionInterruptionListener = (type: AudioSessionInterruptionType) => void
  /**
  * Audio session mode identifiers.
  *  - `default`: The default audio session mode.
  *  - `gameChat`: A mode that the GameKit framework sets on behalf of an application that uses GameKit’s voice chat service.
  *  - `measurement`: A mode that indicates that your app is performing measurement of audio input or output.
  *  - `moviePlayback`: A mode that indicates that your app is playing back movie content.
  *  - `spokenAudio`: A mode used for continuous spoken audio to pause the audio when another app plays a short audio prompt.
  *  - `videoChat`: A mode that indicates that your app is engaging in online video conferencing.
  *  - `videoRecording`: A mode that indicates that your app is recording a movie.
  *  - `voiceChat`: A mode that indicates that your app is performing two-way voice communication, such as using Voice over Internet Protocol (VoIP).
  *  - `voicePrompt`: A mode that indicates that your app plays audio using text-to-speech.
  */
  type AudioSessionMode = 'default' | 'gameChat' | 'measurement' | 'moviePlayback' | 'spokenAudio' | 'videoChat' | 'videoRecording' | 'voiceChat' | 'voicePrompt'
  /**
  * Constants that specify optional audio behaviors.
  *  - `maxWithOthers`: An option that indicates whether audio from this session mixes with audio from active sessions in other audio apps.
  *  - `duckOthers`: An option that reduces the volume of other audio sessions while audio from this session plays.
  *  - `interruptSpokenAudioAndMixWithOthers`: An option that determines whether to pause spoken audio content from other sessions when your app plays its audio.
  *  - `allowBluetoothHFP`: An option that determines whether Bluetooth hands-free devices appear as available input routes.
  *  - `allowBluetoothA2DP`: An option that determines whether you can stream audio from this session to Bluetooth devices that support the Advanced Audio Distribution Profile (A2DP).
  *  - `allowAirplay`: An option that determines whether you can stream audio from this session to AirPlay devices.
  *  - `defaultToSpeaker`: An option that determines whether audio from the session defaults to the built-in speaker instead of the receiver.
  *  - `overrideMutedMicrophoneInterruption`: An option that indicates whether the system interrupts the audio session when it mutes the built-in microphone.
  */
  type AudioSessionCategoryOptions = 'mixWithOthers' | 'duckOthers' | 'interruptSpokenAudioAndMixWithOthers' | 'allowBluetoothHFP' | 'allowBluetoothA2DP' | 'allowAirPlay' | 'defaultToSpeaker' | 'overrideMutedMicrophoneInterruption'
  /**
  * Audio session category identifiers.
  *  - `ambient`: The category for an app in which sound playback is nonprimary — that is, your app also works with the sound turned off.
  *  - `multiRoute`: The category for routing distinct streams of audio data to different output devices at the same time.
  *  - `playAndRecord`: The category for recording (input) and playback (output) of audio, such as for a Voice over Internet Protocol (VoIP) app.
  *  - `playback`: The category for playing recorded music or other sounds that are central to the successful use of your app.
  *  - `record`: The category for recording audio while also silencing playback audio.
  *  - `soloAmbient`: The default audio session category.
  */
  type AudioSessionCategory = 'ambient' | 'multiRoute' | 'playAndRecord' | 'playback' | 'record' | 'soloAmbient'

  /**
   * Audio session port types, matching the values reported by `AVAudioSessionPortDescription.portType`.
   * Newer iOS-only port types (e.g. `continuityMicrophone`) may also be returned as their raw string.
   */
  type AudioSessionPortType =
    | 'builtInMic' | 'headsetMic' | 'lineIn' | 'usbAudio'
    | 'bluetoothHFP' | 'bluetoothLE'
    | 'builtInReceiver' | 'builtInSpeaker' | 'headphones' | 'lineOut'
    | 'bluetoothA2DP' | 'airPlay' | 'hdmi' | 'carAudio'
    | string

  /**
   * Orientation of an input data source (typically a microphone) on the device.
   */
  type AudioSessionDataSourceOrientation = 'top' | 'bottom' | 'front' | 'back' | 'left' | 'right' | 'unknown'

  /**
   * Physical location of an input data source on the device.
   */
  type AudioSessionDataSourceLocation = 'upper' | 'lower' | 'unknown'

  /**
   * Currently selected polar pattern for an input data source.
   */
  type AudioSessionPolarPattern = 'omnidirectional' | 'cardioid' | 'subcardioid' | 'stereo' | 'unknown'

  type AudioSessionDataSource = {
    /** Stable identifier of the data source within the parent port. */
    id: number
    /** Display name of the data source. */
    name: string
    orientation?: AudioSessionDataSourceOrientation
    location?: AudioSessionDataSourceLocation
    selectedPolarPattern?: AudioSessionPolarPattern
  }

  /**
   * A description of an audio input or output port, matching `AVAudioSessionPortDescription`.
   */
  type AudioSessionPort = {
    portType: AudioSessionPortType
    /** A human-readable name suitable for display. */
    portName: string
    /** A stable, opaque identifier for the port. */
    uid: string
    /** Number of audio channels exposed by this port. */
    channels?: number
    /** Indicates whether this port has built-in voice-call audio processing. */
    hasHardwareVoiceCallProcessing?: boolean
    /** Available data sources on this port (e.g. front/back/bottom built-in mics). */
    dataSources?: AudioSessionDataSource[]
    /** ID of the currently selected data source, if any. */
    selectedDataSourceId?: number
  }

  /**
   * Snapshot of the active audio route, with separately-listed input and output ports.
   */
  type AudioRouteDescription = {
    inputs: AudioSessionPort[]
    outputs: AudioSessionPort[]
  }

  /**
   * Reason an audio route change was triggered, mirroring `AVAudioSession.RouteChangeReason`.
   */
  type AudioRouteChangeReason =
    | 'unknown'
    | 'newDeviceAvailable'
    | 'oldDeviceUnavailable'
    | 'categoryChange'
    | 'override'
    | 'wakeFromSleep'
    | 'noSuitableRouteForCategory'
    | 'routeConfigurationChange'

  type AudioRouteChangeListener = (
    reason: AudioRouteChangeReason,
    current: AudioRouteDescription,
  ) => void

  /**
   * Specifies when to pause or stop speech.
   */
  type SpeechBoundary = 'immediate' | 'word'
  /**
   * A distinct voice for use in speech synthesis.
   * See also:
   * * https://developer.apple.com/documentation/avfaudio/avspeechsynthesisvoice
   */
  type SpeechSynthesisVoice = {
    /**
     * The unique identifier of a voice.
     */
    identifier: string
    /**
     * The name of a voice.
     */
    name: string
    /**
     * A BCP 47 code that contains the voice’s language and locale.
     */
    language: string
    /**
     * The speech quality of a voice.
     */
    quality: 'default' | 'premium' | 'enhanced'
    /**
     * The gender for a voice.
     */
    gender: 'male' | 'female' | 'unspecified'
  }
  type SpeechProgressDetails = {
    text: string
    start: number
    end: number
    word: string
  }
  type SpeechSynthesisOptions = {
    /**
     * A boolean value indicates whether the text is a markdown string.
     * Mutually exclusive with `isSSML` — passing both as `true` will reject the promise.
     */
    isMarkdown?: boolean
    /**
     * A boolean value indicates whether the text is an SSML (Speech Synthesis Markup Language)
     * string. The text must be wrapped in a `<speak>...</speak>` root element. Available on iOS 16+.
     *
     * Mutually exclusive with `isMarkdown` — passing both as `true` will reject the promise.
     * If the SSML cannot be parsed, the promise rejects with `"Failed to parse SSML representation."`.
     *
     * Inline SSML tags (e.g. `<prosody>`, `<voice>`, `<break>`) take precedence; the utterance-level
     * `voice` / `rate` / `pitch` / `volume` options still apply as fallbacks for any text that is not
     * overridden by inline tags.
     *
     * See: https://developer.apple.com/documentation/avfaudio/avspeechutterance/init(ssmlrepresentation:)
     */
    isSSML?: boolean
    /**
     * Set this property to a value within the range of 0.5 for lower pitch to 2.0 for higher pitch. The default value is 1.0.
     * This property will override the `Speech.pitch`.
     */
    pitch?: number
    /**
     * The rate the speech synthesizer uses when speaking the utterance.
     */
    rate?: number
    /**
     * Set this property to a value within the range of 0.0 for silent to 1.0 for loudest volume. The default value is 1.0.
     * This property will override the `Speech.volume`.
     */
    volume?: number
    /**
     * The amount of time the speech synthesizer pauses before speaking the utterance.
     * This property will override the `Speech.preUtteranceDelay`.
     */
    preUtteranceDelay?: number
    /**
     * The amount of time the speech synthesizer pauses after speaking an utterance before handling the next utterance in the queue.
     * This property will override the `Speech.postUtteranceDelay`.
     */
    postUtteranceDelay?: number
    /**
     * Set a voice by identifier.
     * This property will override the value set by calling `Speech.setVoiceByIdentifier` or `Speech.setVoiceByLanguage`.
     */
    voiceIdentifier?: string
    /**
     * Set a voice by language code.
     * This property will override the value set by calling `Speech.setVoiceByIdentifier` or `Speech.setVoiceByLanguage`.
     */
    voiceLanguage?: string
  }
  /**
   * Text To Speech.
   */
  namespace Speech {
    /**
     * The default pitch value.
     * Set this property to a value within the range of 0.5 for lower pitch to 2.0 for higher pitch. The default value is 1.0.
     */
    var pitch: number
    /**
     * The rate the speech synthesizer uses when speaking the utterance.
     * The speech rate is a decimal representation within the range of `Speech.minSpeechRate` and `Speech.maxSpeechRate`. Lower values correspond to slower speech, and higher values correspond to faster speech. The default value is `Speech.defaultSpeechRate`.
     */
    var rate: number
    /**
     * The minimum rate the speech synthesizer uses when speaking an utterance.
     */
    const minSpeechRate: number
    /**
     * The maximum rate the speech synthesizer uses when speaking an utterance.
     */
    const maxSpeechRate: number
    /**
     * The default rate the speech synthesizer uses when speaking an utterance.
     */
    const defaultSpeechRate: number
    /**
     * The default volume value.
     * Set this property to a value within the range of 0.0 for silent to 1.0 for loudest volume. The default value is 1.0.
     */
    var volume: number
    /**
     * The amount of time the speech synthesizer pauses before speaking the utterance.
     * When multiple utterances exist in the queue, the speech synthesizer pauses a minimum amount of time equal to the sum of the current utterance’s postUtteranceDelay and the next utterance’s preUtteranceDelay.
     */
    var preUtteranceDelay: number
    /**
     * The amount of time the speech synthesizer pauses after speaking an utterance before handling the next utterance in the queue.
     * When multiple utterances exist in the queue, the speech synthesizer pauses a minimum amount of time equal to the sum of the current utterance’s postUtteranceDelay and the next utterance’s preUtteranceDelay.
     */
    var postUtteranceDelay: number
    /**
     * Retrieves all available voices on the device.
     */
    const speechVoices: Promise<SpeechSynthesisVoice[]>
    /**
     * A string that contains the BCP 47 language and locale code for the user’s current locale.
     */
    const currentLanguageCode: Promise<string>

    /**
     * A Boolean value that specifies whether the app manages the audio session.
     * If you set this value to false, the system creates a separate audio session to automatically manage speech, interruptions, and mixing and ducking the speech with other audio sources.
     */
    var usesApplicationAudioSession: boolean
    /**
     * Speak a text, it will add the utterance to the speech synthesizer’s queue.
     */
    function speak(text: string, options?: SpeechSynthesisOptions): Promise<void>
    /**
     * Synthesize text to the file stored in local documents directory.
     * @param text Text to synthesize
     * @param filePath The path of file to be stored.
     * @example
     * ```ts
     * await Speech.synthesizeToFile(
     *   "Hello **World**",
     *   Path.join(FileManager.documentDirectory), "tts.caf"),
     *   {
     *     isMarkdown: true,
     *   }
     * )
     * ```
     */
    function synthesizeToFile(text: string, filePath: string, options?: SpeechSynthesisOptions): Promise<void>
    /**
     * Pauses speech at the boundary you specify.
     * @param at A string that describes whether to pause speech immediately or only after the synthesizer finishes speaking the current word. Defaults to 'immediate'.
     */
    function pause(at?: SpeechBoundary): Promise<boolean>
    /**
     * Resumes speech from its paused point.
     */
    function resume(): Promise<boolean>
    /**
     * Stops speech at the boundary you specify.
     * @param at A string that describes whether to stop speech immediately or only after the synthesizer finishes speaking the current word. Defaults to 'immediate'.
     */
    function stop(at?: SpeechBoundary): Promise<boolean>
    /**
     * A Boolean value that indicates whether the speech synthesizer is speaking or is in a paused state and has utterances to speak.
     */
    const isSpeaking: Promise<boolean>
    /**
     * A Boolean value that indicates whether a speech synthesizer is in a paused state.
     * If true, the speech synthesizer is in a paused state after beginning to speak an utterance; otherwise, false.
     */
    const isPaused: Promise<boolean>
    /**
     * Set speech voice by identifier.
     */
    function setVoiceByIdentifier(identifier: string): Promise<boolean>
    /**
     * Set speech voice by language.
     */
    function setVoiceByLanguage(language: string): Promise<boolean>
    function addListener(event: 'start', listener: () => void): void
    function addListener(event: 'pause', listener: () => void): void
    function addListener(event: 'continue', listener: () => void): void
    function addListener(event: 'finish', listener: () => void): void
    function addListener(event: 'cancel', listener: () => void): void
    function addListener(event: 'progress', listener: (details: SpeechProgressDetails) => void): void
    function removeListener(event: 'start', listener: () => void): void
    function removeListener(event: 'pause', listener: () => void): void
    function removeListener(event: 'continue', listener: () => void): void
    function removeListener(event: 'finish', listener: () => void): void
    function removeListener(event: 'cancel', listener: () => void): void
    function removeListener(event: 'progress', listener: (details: SpeechProgressDetails) => void): void
  }

  /**
   * The interface for managing the speech recognizer process.
   */
  namespace SpeechRecognition {
    /**
     * Returns the list of locales that are supported by the speech recognizer.
     */
    const supportedLocales: string[]
    /**
     * Returns a boolean that indicates whether the recognizer is running.
     */
    const isRecognizing: boolean
    /**
     * Start a speech audio buffer recognition request. Return a boolean value that indicates whether the operation was successfully.
     */
    function start(options: {
      /**
       * The locale string representing the language you want to use for speech recognition. For a list of languages supported by the speech recognizer, see `supportedLocales`.
       */
      locale?: string
      /**
       * A boolean value that indicates whether you want intermediate results returned for each utterance.
       */
      partialResults?: boolean
      /**
       * A boolean value that indicates whether to add punctuation to speech recognition results.
       */
      addsPunctuation?: boolean
      /**
       * A boolean value that determines whether a request must keep its audio data on the device.
       */
      requestOnDeviceRecognition?: boolean
      /**
       * A value that indicates the type of speech recognition being performed. Defaults to `unspecified`.
       */
      taskHint?: RecognitionTaskHint
      /**
       * A boolean that indicates whether use the default settings for `SharedAudioSession`. Defaults to true.
       */
      useDefaultAudioSessionSettings?: boolean
      /**
       * Preferred audio input port to use for this recognition session.
       *
       * - `'auto'` (default): use whatever input the system selects (typically the most-recently-connected
       *   Bluetooth/headset mic if present).
       * - `'builtInMic'`: force the device's built-in microphone, even when a Bluetooth headset is
       *   connected. Combined with the default audio session settings, this lets you keep wireless
       *   headphones for playback while recording from the built-in mic for better input quality.
       *
       * The preference is applied after the audio session is activated. If `builtInMic` is not
       * available on the device, the call still succeeds but the input falls back to the system default.
       */
      preferredInput?: 'auto' | 'builtInMic'
      /**
       * The function to call when partial or final results are available, or when an error occurs. If the `partialResults` property is true, this function may be called multiple times to deliver the partial and final results.
       *
       * @param result A `SpeechRecognitionResult` containing the partial or final transcriptions of the audio content.
       */
      onResult: (result: SpeechRecognitionResult) => void
      /**
       * An optional listener that is notified when the sound level of the input changes. Use this to update the UI in response to more or less input.
       */
      onSoundLevelChanged?: (soundLevel: number) => void
    }): Promise<boolean>
    /**
     * Start a request to recognize speech in a recorded audio file.
     */
    function recognizeFile(options: {
      filePath: string
      /**
       * The locale string representing the language you want to use for speech recognition. For a list of languages supported by the speech recognizer, see `supportedLocales`.
       */
      locale?: string
      /**
       * A boolean value that indicates whether you want intermediate results returned for each utterance.
       */
      partialResults?: boolean
      /**
       * A boolean value that indicates whether to add punctuation to speech recognition results.
       */
      addsPunctuation?: boolean
      /**
       * A boolean value that determines whether a request must keep its audio data on the device.
       */
      requestOnDeviceRecognition?: boolean
      /**
       * A value that indicates the type of speech recognition being performed. Defaults to `unspecified`.
       */
      taskHint?: RecognitionTaskHint
      /**
       * The function to call when partial or final results are available, or when an error occurs. If the `partialResults` property is true, this function may be called multiple times to deliver the partial and final results.
       *
       * @param result A `SpeechRecognitionResult` containing the partial or final transcriptions of the audio content.
       */
      onResult: (result: SpeechRecognitionResult) => void
    }): Promise<boolean>
    /**
     * Stop speech recognition request. Return a boolean value that indicates whether the operation was successfully.
     */
    function stop(): Promise<void>
  }
  /**
  * The type of task for which you are using speech recognition.
  *  - `confirmation`: Use this hint type when you are using speech recognition to handle confirmation commands, such as "yes," "no," or "maybe."
  *  - `dictation`: Use this hint type when you are using speech recognition for a task that's similar to the keyboard's built-in dictation function.
  *  - `search`: Use this hint type when you are using speech recognition to identify search terms.
  *  - `unspecified`: Use this hint type when the intended use for captured speech does not match the other task types.
  */
  type RecognitionTaskHint = 'confirmation' | 'dictation' | 'search' | 'unspecified'
  type SpeechRecognitionResult = {
    /**
     * A boolean value that indicates whether speech recognition is complete and whether the transcriptions are final.
     */
    isFinal: boolean
    /**
     * Convenience alias for `bestTranscription.formattedString`. Kept for backward compatibility.
     */
    text: string
    /**
     * The transcription with the highest confidence level.
     */
    bestTranscription: SpeechTranscription
    /**
     * Alternative transcriptions of the audio, sorted in descending order of confidence.
     */
    transcriptions: SpeechTranscription[]
    /**
     * Additional speech metrics. Only available on final results (iOS 14.5+).
     */
    metadata?: SpeechRecognitionMetadata
  }

  /**
   * A transcription of recognized speech.
   */
  type SpeechTranscription = {
    /**
     * The entire transcription of utterances, formatted into a single, user-displayable string.
     */
    formattedString: string
    /**
     * The individual word/utterance segments that compose this transcription.
     */
    segments: SpeechTranscriptionSegment[]
  }

  /**
   * A single segment within a `SpeechTranscription`, typically corresponding to a word.
   */
  type SpeechTranscriptionSegment = {
    /**
     * The text content of this segment.
     */
    substring: string
    /**
     * The UTF-16 character range of `substring` within the parent transcription's `formattedString`.
     */
    substringRange: {
      location: number
      length: number
    }
    /**
     * The seconds offset, relative to the audio start, at which this segment was spoken.
     */
    timestamp: number
    /**
     * The duration in seconds of this segment within the audio.
     */
    duration: number
    /**
     * Confidence in the accuracy of this segment, in the range [0.0, 1.0]. Only meaningful on final results; partial results typically report 0.
     */
    confidence: number
    /**
     * Alternative substrings the recognizer also considered for this segment.
     */
    alternativeSubstrings: string[]
  }

  /**
   * Aggregate speech metrics for a final recognition result.
   */
  type SpeechRecognitionMetadata = {
    /**
     * Speaking rate in words per minute.
     */
    speakingRate: number
    /**
     * Average pause duration in seconds between words.
     */
    averagePauseDuration: number
    /**
     * Seconds offset within the audio at which the user started speaking.
     */
    speechStartTimestamp: number
    /**
     * Duration in seconds of the spoken speech.
     */
    speechDuration: number
  }

  type MediaItem = {
    /**
     * The title or name of the media item.
     */
    title: string
    /**
     * The performing artists for a media item — which may vary from the primary artist for the album that a media item belongs to.
     */
    artist?: string
    /**
     * The artwork image for the media item.
     */
    artwork?: UIImage
    /**
     * The track number of the media item, for a media item that is part of an album.
     */
    albumTrackNumber?: number
    /**
     * The number of tracks for the album that contains the media item.
     */
    albumTrackCount?: number
    /**
     * The key for the persistent identifier for the media item.
     */
    persistentID?: number
    /**
     * The media type of the media item.
     */
    mediaType?: 'music' | 'podcast' | 'audioBook' | 'anyAudio' | 'movie' | 'tvShow' | 'audioITunesU' | 'videoPodcast' | 'musicVideo' | 'videoITunesU' | 'homeVideo' | 'anyVideo' | 'any'
    /**
     * The music or film genre of the media item.
     */
    genre?: string
    /**
     * The disc number of the media item, for a media item that is part of a multidisc album.
     */
    discNumber?: number
    /**
     * The number of discs for the album that contains the media item.
     */
    discCount?: number
    /**
     * The musical composer for the media item.
     */
    composer?: string
    /**
     * The playback duration of the media item.
     */
    playbackDuration?: DurationInSeconds
    /**
     * The title of an album.
     */
    albumTitle?: string
  }

  /**
   * The commands that respond to remote control events sent by external accessories and system controls.
   *  - `play`: The command for starting playback of the current item.
   *  - `pause`: The command for pausing playback of the current item.
   *  - `stop`: The command for stopping playback of the current item.
   *  - `togglePausePlay`: The command for toggling between playing and pausing the current item.
   *  - `nextTrack`: The command for selecting the next track.
   *  - `previousTrack: The command for selecting the previous track.
   *  - `changeRepeatMode`: The command for changing the repeat mode.
   *  - `changeShuffleMode`: The command for changing the shuffle mode.
   *  - `changePlaybackRate`: The command for changing the playback rate of the current media item.
   *  - `seekBackward`: The command for seeking backward through a single media item.
   *  - `seekForward`: The command for seeking forward through a single media item.
   *  - `skipBackward`: The command for playing a previous point in a media item.
   *  - `skipForward`: The command for playing a future point in a media item.
   *  - `changePlaybackPosition`: The command for changing the playback position in a media item.
   *  - `rating`: The command for rating a media item.
   *  - `like`: The command for indicating that a user likes what is currently playing.
   *  - `dislike`: The command for indicating that a user dislikes what is currently playing.
   *  - `bookmark`: The command for indicating that a user wants to remember a media item.
   *  - `enableLanguageOption`: The command for enabling a language option.
   *  - `disableLanguageOption`: The command for disabling a language option
   */
  type MediaPlayerRemoteCommand =
    | 'pause' | 'play' | 'stop' | 'togglePausePlay'
    | 'nextTrack' | 'previousTrack' | 'changeRepeatMode' | 'changeShuffleMode'
    | 'changePlaybackRate' | 'seekBackward' | 'seekForward' | 'skipBackward' | 'skipForward' | 'changePlaybackPosition'
    | 'rating' | 'like' | 'dislike'
    | 'bookmark'
    | 'enableLanguageOption' | 'disableLanguageOption'

  /**
   * The type of media currently playing.
   */
  enum MediaType {
    audio,
    video,
    none
  }

  type NowPlayingInfo = {
    /**
     * The title or name of the media item.
     */
    title: string
    /**
     * The performing artists for a media item — which may vary from the primary artist for the album that a media item belongs to.
     */
    artist?: string
    /**
     * The artwork image for the media item.
     */
    artwork?: UIImage
    /**
     * The title of an album.
     */
    albumTitle?: string
    /**
     * Defaults to `audio`.
     */
    mediaType?: MediaType
    /**
     * Defaults to 0.
     */
    playbackRate?: number
    /**
     * Defaults to 0.
     */
    elapsedPlaybackTime?: DurationInSeconds
    /**
     * Defaults to 0.
     */
    playbackDuration?: DurationInSeconds
    /**
     * Defaults to `false`. Set to `true` for live streams (e.g., radio
     * broadcasts) so the system hides the progress bar in the Lock Screen
     * and Control Center Now Playing UI.
     */
    isLiveStream?: boolean
  }

  type MediaPlayerRemoteCommandEvent = {
    /**
     * The time the event occurred.
     */
    timestamp: number
  }

  type MediaPlayerSkipIntervalCommandEvent = MediaPlayerRemoteCommandEvent & {
    /**
     * The chosen interval for this skip command event.
     */
    interval: number
  }

  /**
   * The type of seek command event.
   */
  enum MediaPlayerSeekCommandEventType {
    beginSeeking,
    endSeeking
  }

  type MediaPlayerSeekCommandEvent = MediaPlayerRemoteCommandEvent & {
    /**
     * The type of seek command event, which specifies whether an external player began or ended seeking.
     */
    type: MediaPlayerSeekCommandEventType
  }

  /**
   * An event requesting a change in the rating.
   */
  type MediaPlayerRatingCommandEvent = MediaPlayerRemoteCommandEvent & {
    /**
     * The rating for the command event.
     */
    rating: number
  }

  /**
   * An event requesting a change in the playback rate.
   */
  type MediaPlayerChangePlaybackRateCommandEvent = MediaPlayerRatingCommandEvent & {
    /**
     * The chosen playback rate for the command event.
     */
    playbackRate: number
  }

  /**
   * An event requesting a change in the feedback setting.
   */
  type MediaPlayerFeedbackCommandEvent = MediaPlayerRemoteCommandEvent & {
    /**
     * A Boolean value that indicates whether an app should perform a negative command appropriate to the target.
     */
    isNegative: boolean
  }

  /**
   * An event requesting a change in the playback position.
   */
  type MediaPlayerChangePlaybackPositionCommandEvent = MediaPlayerRemoteCommandEvent & {
    /**
     * The playback position used when setting the current time of the player.
     */
    positionTime: number
  }

  enum MediaPlayerShuffleType {
    off,
    /**
     * Nothing is shuffled during playback.
     */
    items,
    /**
     * Individual items are shuffled during playback.
     */
    collections = 2
  }

  enum MediaPlayerRepeatType {
    off,
    /**
     * Nothing is repeated during playback.
     */
    one,
    /**
     * Repeat a single item indefinitely.
     */
    all,
  }

  type MediaPlayerChangeShuffleModeCommandEvent = MediaPlayerRemoteCommandEvent & {
    /**
     * The desired shuffle type to use when fulfilling the request.
     */
    shuffleType: MediaPlayerShuffleType
    /**
     * Whether or not the selection should be preserved between playback sessions
     */
    preservesShuffleMode: boolean
  }

  type MediaPlayerChangeRepeatModeCommandEvent = MediaPlayerRemoteCommandEvent & {
    /**
     * The desired repeat type to use when fulfilling the request.
     */
    repeatType: MediaPlayerRepeatType
    /**
     * Whether or not the selection should be preserved between playback sessions
     */
    preservesRepeatMode: boolean
  }

  enum MediaPlayerNowPlayingInfoLanguageOptionType {
    audible,
    legible,
  }

  type MediaPlayerNowPlayingInfoLanguageOption = {
    /**
     * The unique identifier for the language option.
     */
    identifier?: string
    /**
     * A boolean value that determines whether to use the best audible language option based on the system preferences.
     */
    isAutomaticLegibleLanguageOption: boolean
    /**
     * A boolean value that determines whether to use the best legible language option based on the system preferences.
     */
    isAutomaticAudibleLanguageOption: boolean
    /**
     * The type of language option.
     */
    languageOptionType: MediaPlayerNowPlayingInfoLanguageOptionType
    /**
     * The abbreviated language code for the language option.
     */
    languageTag?: string
    /**
     * The characteristics that describe the content of the language option.
     */
    languageOptionCharacteristics?: string[]
    /**
     * The display name for a language option.
     */
    displayName?: string
  }

  enum MediaPlayerChangeLanguageOptionSetting {
    none,
    /**
     * No Language Option Change
     */
    nowPlayingItemOnly,
    /**
     * The Language Option change applies only the the now playing item
     */
    permanent,
  }

  type MediaPlayerChangeLanguageOptionCommandEvent = MediaPlayerRemoteCommandEvent & {
    /**
     * The requested language option to change.
     */
    languageOption: MediaPlayerNowPlayingInfoLanguageOption
    /**
     * The extent of the language setting change.
     */
    setting: MediaPlayerChangeLanguageOptionSetting
  }

  enum MediaPlayerPlaybackState {
    unknown,
    /**
     * The app is currently playing a media item.
     */
    playing,
    /**
     * 
     */
    paused,
    /**
     * The app has stopped playing.
     */
    stopped,
    /**
     * The app has been interrupted during playback.
     */
    interrupted,
  }

  /**
   * Identifies which earbud (or aggregate source) produced a `HeadphoneDeviceMotion` sample.
   */
  type HeadphoneSensorLocation = 'default' | 'leftHeadphone' | 'rightHeadphone'

  /**
   * Calibration accuracy of the magnetic field reading for a `HeadphoneDeviceMotion` sample.
   */
  type HeadphoneMagneticFieldAccuracy = 'uncalibrated' | 'low' | 'medium' | 'high'

  /**
   * A 3D vector value used by `HeadphoneDeviceMotion`.
   */
  type HeadphoneVector3 = {
    x: number
    y: number
    z: number
  }

  /**
   * Device attitude (orientation) for a `HeadphoneDeviceMotion` sample, in radians for Euler angles.
   */
  type HeadphoneAttitude = {
    /**
     * Pitch (in radians).
     */
    pitch: number
    /**
     * Roll (in radians).
     */
    roll: number
    /**
     * Yaw (in radians).
     */
    yaw: number
    /**
     * Quaternion representation of the same orientation.
     */
    quaternion: {
      x: number
      y: number
      z: number
      w: number
    }
  }

  /**
   * A single device motion sample streamed from a connected pair of headphones.
   *
   * `userAcceleration` is in G's, `rotationRate` is in radians per second, and `gravity` is in G's.
   * `attitude` describes the orientation of the headphones relative to a reference frame.
   */
  type HeadphoneDeviceMotion = {
    /**
     * The time, in seconds, at which the motion data was generated. Monotonic and relative to device boot.
     */
    timestamp: number
    /**
     * The orientation of the headphones at the moment the sample was captured.
     */
    attitude: HeadphoneAttitude
    /**
     * The rotation rate, in radians per second, around each axis.
     */
    rotationRate: HeadphoneVector3
    /**
     * The acceleration that the user is giving to the device, in G's.
     */
    userAcceleration: HeadphoneVector3
    /**
     * The gravity acceleration vector expressed in the headphones' reference frame, in G's.
     */
    gravity: HeadphoneVector3
    /**
     * Which earbud produced the sample (or `default` if unspecified).
     */
    sensorLocation: HeadphoneSensorLocation
    /**
     * Heading angle, in degrees, in the range [0, 360). Omitted when not available.
     */
    heading?: number
    /**
     * Calibrated magnetic field. Omitted when calibration is not yet available.
     */
    magneticField?: {
      field: HeadphoneVector3
      accuracy: HeadphoneMagneticFieldAccuracy
    }
  }

  /**
   * Streams device motion data from headphones that support spatial audio with dynamic head tracking
   * (such as AirPods Pro, AirPods Max, and AirPods 3).
   *
   * Requires iOS 14.0+, the `NSMotionUsageDescription` key in Info.plist.
   *
   * @example
   * ```ts
   * if (HeadphoneMotionManager.isAvailable) {
   *   HeadphoneMotionManager.addListener('connect', () => console.log('connected'))
   *   await HeadphoneMotionManager.startDeviceMotionUpdates({
   *     onUpdate: motion => console.log(motion.attitude.yaw),
   *   })
   * }
   * ```
   */
  namespace HeadphoneMotionManager {
    /**
     * Whether the current device supports headphone motion data and a compatible pair of headphones is reachable.
     */
    const isAvailable: boolean
    /**
     * Whether headphone motion updates are currently being delivered.
     */
    const isActive: boolean

    /**
     * Start streaming device motion updates from connected headphones.
     *
     * Resolves with `true` once the stream has been started. Authorization is handled internally:
     * the first call automatically triggers the system Motion & Fitness permission prompt, and
     * the promise is rejected with a clear error if motion access has been denied or restricted.
     *
     * Only one active subscription is supported at a time — calling `startDeviceMotionUpdates` while
     * another stream is active replaces the previous handler.
     */
    function startDeviceMotionUpdates(options: {
      /**
       * Called for every motion sample produced by the headphones.
       */
      onUpdate: (motion: HeadphoneDeviceMotion) => void
      /**
       * Optional handler invoked when CoreMotion reports an error during streaming.
       */
      onError?: (error: Error) => void
    }): Promise<boolean>

    /**
     * Stop the current motion stream. Safe to call when no stream is active.
     */
    function stopDeviceMotionUpdates(): void

    /**
     * Subscribe to a connection event. `connect` fires when supported headphones become reachable;
     * `disconnect` fires when they go away.
     */
    function addListener(event: 'connect', listener: () => void): void
    function addListener(event: 'disconnect', listener: () => void): void

    /**
     * Remove a previously registered listener for the given event.
     */
    function removeListener(event: 'connect', listener: () => void): void
    function removeListener(event: 'disconnect', listener: () => void): void
  }

  /**
   * This interface is used to interact with NowPlayingCenter, display NowPlayingInfo and register commands and related handlers.
   */
  namespace MediaPlayer {
    /**
     * The current Now Playing information for the default Now Playing info center.
     * To clear the now playing info center dictionary, set it to null.
     */
    var nowPlayingInfo: NowPlayingInfo | null
    /**
     * The current playback state of the Scripting app.
     */
    var playbackState: MediaPlayerPlaybackState
    /**
     * Providing an array of commands, indicates that the designated elements are enabled so users can interact with them.
     * Other commands not included will be shown as non-interactive in the UI, and your script will not receive these events.
     */
    function setAvailableCommands(commands: MediaPlayerRemoteCommand[]): void
    /**
     * Register the command handler, the callback function will be called when a command event was sent to your script.
     */
    var commandHandler: ((command: "pause" | "play" | "stop" | "togglePausePlay" | "nextTrack" | "previousTrack", event: MediaPlayerRemoteCommandEvent) => void)
      | ((command: "like" | "dislike" | "bookmark", event: MediaPlayerFeedbackCommandEvent) => void)
      | ((command: "seekBackward" | "seekForward", event: MediaPlayerSeekCommandEvent) => void)
      | ((command: "skipBackward" | "skipForward", event: MediaPlayerSkipIntervalCommandEvent) => void)
      | ((command: "rating", event: MediaPlayerRatingCommandEvent) => void)
      | ((command: "changeRepeatMode", event: MediaPlayerChangeRepeatModeCommandEvent) => void)
      | ((command: "changeShuffleMode", event: MediaPlayerChangeShuffleModeCommandEvent) => void)
      | ((command: "enableLanguageOption" | "disableLanguageOption", event: MediaPlayerChangeLanguageOptionCommandEvent) => void)
      | undefined
      | null
  }

  namespace SystemMusicPlayer {
    type PlaybackState =
      | "stopped"
      | "playing"
      | "paused"
      | "interrupted"
      | "seekingForward"
      | "seekingBackward"

    type RepeatMode =
      | "none"
      | "one"
      | "all"
      | "default"

    type ShuffleMode =
      | "off"
      | "songs"
      | "albums"
      | "default"

    type EventType =
      | "playbackStateDidChange"
      | "nowPlayingItemDidChange"
      | "volumeDidChange"

    type EventPayloadMap = {
      playbackStateDidChange: PlaybackState
      nowPlayingItemDidChange: NowPlayingItem | null
      volumeDidChange: null
    }

    type SetQueueByStoreIDsOptions = {
      storeIDs: string[]
      startItemID?: string
      startTime?: number
    }

    type SetQueueByPersistentIDsOptions = {
      persistentIDs: string[]
      startItemID?: string
      startTime?: number
    }

    type NowPlayingItem = {
      persistentID: string
      title: string
      playbackDuration: number
      playbackStoreID?: string
      artist?: string
      albumTitle?: string
      albumArtist?: string
      genre?: string
      composer?: string
    }

    function setQueueByStoreIDs(
      options: SetQueueByStoreIDsOptions
    ): Promise<void>

    function setQueueByPersistentIDs(
      options: SetQueueByPersistentIDsOptions
    ): Promise<void>

    function prepare(): Promise<void>
    function play(): Promise<void>
    function pause(): Promise<void>
    function stop(): Promise<void>
    function skipToNextItem(): Promise<void>
    function skipToPreviousItem(): Promise<void>
    function seek(to: number): Promise<void>
    function setCurrentPlaybackTime(seconds: number): Promise<void>
    function setCurrentPlaybackRate(rate: number): Promise<void>
    function setRepeatMode(mode: RepeatMode): Promise<void>
    function setShuffleMode(mode: ShuffleMode): Promise<void>

    function indexOfNowPlayingItem(): number
    function getNowPlayingItem(): NowPlayingItem | null
    function getPlaybackState(): PlaybackState
    function getCurrentPlaybackTime(): number
    function getCurrentPlaybackRate(): number
    function getRepeatMode(): RepeatMode
    function getShuffleMode(): ShuffleMode

    function addEventListener<T extends EventType>(
      type: T,
      listener: (payload: EventPayloadMap[T]) => void
    ): void

    function removeEventListener<T extends EventType>(
      type: T,
      listener: (payload: EventPayloadMap[T]) => void
    ): void
  }

  enum TimeControlStatus {
    paused,
    waitingToPlayAtSpecifiedRate,
    playing,
  }

  /**
   * Represents a single metadata item.
   */
  class AVMetadataItem {
    private constructor()
    /**
     * The key of the metadata item.
     */
    key: string
    /**
     * The common key of the metadata item.
     * This value contains the key that most closely corresponds to the key property, but that belongs to the common key space. You can use this key to locate metadata items irrespective of the underlying media format.
     */
    commonKey?: string
    /**
     * The identifier of the metadata item.
     */
    identifier?: string
    /**
     * The extended language tag of the metadata item.
     */
    extendedLanguageTag?: string
    /**
     * The locale of the metadata item.
     */
    locale?: string
    /**
     * The timestamp of the metadata item in seconds.
     */
    time?: number
    /**
     * The duration of the metadata item in seconds.
     */
    duration?: number
    /**
     * The start date of the metadata item. The value is null if the metadata item doesn’t provide a start date.
     */
    startDate?: Date
    /**
     * The data type of the metadata item.
     */
    dataType?: string
    /**
     * Extra attributes, when they’re present, are specific to metadata container formats and keys in their associated key-spaces. For example, a metadata item can represent the “attached picture” frame defined by the ID3 tag specification with keyspace id3 and key id3MetadataKeyAttachedPicture, a value that carries the image data, and extra attributes that include a description of the picture as carried in the 'APIC' frame of the ID3 tag.
     */
    extraAttributes: Promise<Record<string, any> | null>
    /**
     * The value of the metadata item as a `Data` type.
     */
    dataValue: Promise<Data | null>
    /**
     * The value of the metadata item as a `string` type.
     */
    stringValue: Promise<string | null>
    /**
     * The value of the metadata item as a `number` type.
     */
    numberValue: Promise<number | null>
    /**
     * The value of the metadata item as a `Date` type.
     */
    dateValue: Promise<Date | null>
  }

  /**
   * Rounding methods to use when performing time calculations.
   *  - `quickTime`: Rounds using the QuickTime method.
   *  - `roundAwayFromZero`: Rounds away from zero.
   *  - `roundTowardZero`: Rounds toward zero.
   *  - `roundHalfAwayFromZero`: Rounds half away from zero.
   *  - `roundTowardNegativeInfinity`: Rounds toward negative infinity.
   *  - `roundTowardPositiveInfinity`: Rounds toward positive infinity.
   *  - `default`: The default rounding method. This value is equal to `roundHalfAwayFromZero`.
   */
  type MediaTimeRoundingMethod = 'quickTime' | 'roundAwayFromZero' | 'roundTowardZero' | 'roundHalfAwayFromZero' | 'roundTowardNegativeInfinity' | 'roundTowardPositiveInfinity' | 'default'

  /**
   * Represents a media time.
   */
  class MediaTime {
    private constructor()

    readonly seconds: number
    readonly isValid: boolean
    readonly isPositiveInfinity: boolean
    readonly isNegativeInfinity: boolean
    readonly isIndefinite: boolean
    readonly isNumeric: boolean
    readonly hasBeenRounded: boolean

    convertScale(newTimescale: number, method: MediaTimeRoundingMethod): MediaTime
    getSeconds(): number
    minus(other: MediaTime): MediaTime
    plus(other: MediaTime): MediaTime
    lt(other: MediaTime): boolean
    gt(other: MediaTime): boolean
    lte(other: MediaTime): boolean
    gte(other: MediaTime): boolean
    eq(other: MediaTime): boolean
    neq(other: MediaTime): boolean

    /**
     * Makes a media time.
     * @param options The options to make the media time.
     * 
     * Makes with `value` and `timescale`:
     * @param options.value The value of the media time.
     * @param options.timescale The timescale of the media time.
     * 
     * Makes with `seconds` and `preferredTimescale`:
     * @param options.seconds The seconds of the media time.
     * @param options.preferredTimescale The preferred timescale of the media time.
     * 
     * @returns The media time. If the media time is invalid, then `MediaTime.invalid()` is returned.
     */
    static make(options: {
      value: number
      timescale: number
    } | {
      seconds: number
      preferredTimescale: number
    }): MediaTime
    static zero(): MediaTime
    static invalid(): MediaTime
    static indefinite(): MediaTime
    static positiveInfinity(): MediaTime
    static negativeInfinity(): MediaTime
  }

  /**
   * The media type of an `AVAssetTrack`.
   */
  type AVMediaType = 'video' | 'audio' | 'subtitle' | 'text' | 'closedCaption' | 'metadata' | 'muxed' | 'timecode'

  /**
   * Options for generating still images from an `AVAsset`.
   */
  type AVAssetImageGenerateOptions = {
    /**
     * Maximum size in pixels for the generated image. The aspect ratio of the source is preserved.
     * If omitted, images are generated at the natural size of the asset.
     */
    maximumSize?: Size
    /**
     * The maximum amount of time before the requested time the image generator may use to find a frame.
     * Defaults to `MediaTime.zero()` (exact frame match).
     */
    toleranceBefore?: MediaTime
    /**
     * The maximum amount of time after the requested time the image generator may use to find a frame.
     * Defaults to `MediaTime.zero()` (exact frame match).
     */
    toleranceAfter?: MediaTime
    /**
     * Whether the generated image should respect the asset's preferred track transform
     * (rotation/mirroring). Defaults to `true`.
     */
    appliesPreferredTrackTransform?: boolean
  }

  /**
   * Represents a single track inside an `AVAsset`. Most properties are loaded asynchronously,
   * because they may require parsing the underlying media container.
   *
   * Instances are created via `AVAsset.loadTracks(...)`; do not construct directly.
   */
  class AVAssetTrack {
    private constructor()
    /** A persistent identifier for the track within the asset. */
    readonly trackID: number
    /** The media type of the track (video / audio / subtitle / ...). */
    readonly mediaType: AVMediaType
    /** The natural dimensions of the visual portion of the track, in pixels. */
    loadNaturalSize(): Promise<Size>
    /** The natural timescale of the track. */
    loadNaturalTimeScale(): Promise<number>
    /** The frame rate of the track, in frames per second. */
    loadNominalFrameRate(): Promise<number>
    /** The estimated data rate of the track, in bits per second. */
    loadEstimatedDataRate(): Promise<number>
    /** The time range of the track within the asset's overall timeline. */
    loadTimeRange(): Promise<{ start: MediaTime; duration: MediaTime }>
    /** ISO 639-2/T language code of the track, or `null` if unspecified. */
    loadLanguageCode(): Promise<string | null>
  }

  /**
   * Represents a media asset (audio / video) backed by an iOS `AVURLAsset`.
   *
   * `AVAsset` is a heavyweight handle. Call `dispose()` when you are done, or rely on the
   * automatic cleanup that fires when the script finishes.
   *
   * Validation:
   *  - The constructor does not verify file existence or URL reachability.
   *  - For remote URLs, only obviously malformed strings (where `URL(string:)` returns nil)
   *    throw immediately. 404 / network errors / missing local files surface as Promise
   *    rejections on the first `loadXxx()` call.
   */
  class AVAsset {
    /**
     * @param filePathOrURL Local file path or `http(s)://` URL.
     * @param options.headers HTTP headers used when `filePathOrURL` is remote.
     * @param options.preferPreciseDuration Whether iOS should scan the file to get a precise
     *   duration. Defaults to `true`. Required for VBR formats like mp3 — without it,
     *   `loadDuration()` may return a `MediaTime` whose `seconds` is `NaN`. Setting `false`
     *   speeds up remote asset loading at the cost of accuracy for those formats.
     *
     * Note on remote VBR audio (mp3): even with `preferPreciseDuration: true`, iOS computes
     * mp3 duration by scanning frames via byte-range HTTP requests. If the remote server
     * does not advertise `Accept-Ranges: bytes` and respond `206 Partial Content` to
     * `Range:` requests, `loadDuration()` will resolve with an indefinite `MediaTime`
     * (`seconds === NaN`, `isIndefinite === true`). Either host the file on a range-capable
     * CDN, or download it locally first (e.g. via `fetch()` + `FileManager.writeAsBytes()`)
     * before constructing the asset.
     */
    constructor(filePathOrURL: string, options?: {
      headers?: Record<string, string>
      preferPreciseDuration?: boolean
    })

    /** The original file path or URL string used to construct this asset. */
    readonly source: string

    /** Loads the duration of the asset. */
    loadDuration(): Promise<MediaTime>
    /** Whether the asset can be played back. */
    loadIsPlayable(): Promise<boolean>
    /** Whether the asset can be exported with `AVAssetExportSession`. */
    loadIsExportable(): Promise<boolean>
    /** Whether the asset's media data can be read. */
    loadIsReadable(): Promise<boolean>
    /** Whether the asset has DRM-protected content. */
    loadHasProtectedContent(): Promise<boolean>
    /**
     * The preferred affine transform (rotation/scale/translation) for the asset's video.
     * Returned as the 6 components of a `CGAffineTransform`.
     */
    loadPreferredTransform(): Promise<{ a: number; b: number; c: number; d: number; tx: number; ty: number }>

    /**
     * Loads the asset's metadata (all formats).
     * @returns A promise that resolves to an array of `AVMetadataItem`, or `null` if unavailable.
     */
    loadMetadata(): Promise<AVMetadataItem[] | null>
    /**
     * Loads the asset's common metadata. Each returned `AVMetadataItem` provides a `commonKey`.
     */
    loadCommonMetadata(): Promise<AVMetadataItem[] | null>

    /**
     * Loads the asset's tracks, optionally filtered by media type.
     * @param mediaType If provided, only tracks of that media type are returned. Otherwise all tracks are returned.
     */
    loadTracks(mediaType?: AVMediaType): Promise<AVAssetTrack[]>

    /**
     * Generates a still image at the given time.
     * @param time The requested presentation time.
     * @param options Optional generation parameters.
     * @returns A promise resolving to the generated image and the actual time of the chosen frame,
     *          or rejecting with the underlying generator error.
     */
    generateImage(
      time: MediaTime,
      options?: AVAssetImageGenerateOptions
    ): Promise<{ image: UIImage; actualTime: MediaTime }>

    /**
     * Generates still images for an array of times. Each time is reported independently:
     * successful entries carry `image` and `actualTime`; failed entries carry `error`.
     */
    generateImages(
      times: MediaTime[],
      options?: AVAssetImageGenerateOptions
    ): Promise<Array<
      | { requestedTime: MediaTime; actualTime: MediaTime; image: UIImage }
      | { requestedTime: MediaTime; error: string }
    >>

    /**
     * Releases the underlying `AVURLAsset`. Subsequent `loadXxx()` calls will reject.
     * Auto-called when the script finishes.
     */
    dispose(): void
  }

  /**
   * Result for a single requested time in `AVAssetImageGenerator.generate(...)`.
   * Each requested time is reported independently with its own status.
   */
  type AVAssetImageGenerationResult =
    | { requestedTime: MediaTime; actualTime: MediaTime; image: UIImage; status: 'succeeded' }
    | { requestedTime: MediaTime; status: 'failed'; error: string }
    | { requestedTime: MediaTime; status: 'cancelled' }

  /**
   * Extracts still images from an `AVAsset`'s video track.
   *
   * Compared to the one-shot `AVAsset.generateImage(...)`, this is a reusable generator that
   * keeps its configuration across calls, can stream results frame-by-frame as they decode,
   * and can be cancelled mid-flight. Prefer it for cover/thumbnail extraction at scale or
   * per-frame ML / OCR pipelines.
   *
   * Local files only, like the other low-level AVAsset companions — download remote assets first.
   */
  class AVAssetImageGenerator {
    /**
     * @param asset A non-disposed `AVAsset`. Throws if the asset is invalid or disposed.
     */
    constructor(asset: AVAsset)

    /**
     * Maximum size in pixels for generated images; aspect ratio is preserved.
     * If omitted, images are generated at the asset's natural size.
     */
    maximumSize?: Size
    /** Tolerance before the requested time the generator may use to find a frame. */
    requestedTimeToleranceBefore?: MediaTime
    /** Tolerance after the requested time the generator may use to find a frame. */
    requestedTimeToleranceAfter?: MediaTime
    /** Whether to respect the asset's preferred track transform (rotation/mirroring). Defaults to `true`. */
    appliesPreferredTrackTransform: boolean
    /** The aperture mode used when generating images. */
    apertureMode?: 'cleanAperture' | 'productionAperture' | 'encodedPixels'

    /**
     * Generates a single image at the given time.
     * @returns The generated image plus the actual time of the chosen frame, or rejects on error.
     */
    copyImage(time: MediaTime): Promise<{ image: UIImage; actualTime: MediaTime }>

    /**
     * Generates images for an array of times, invoking `onFrame` as each one resolves
     * (succeeded / failed / cancelled). The returned promise resolves once every requested
     * time has been reported.
     */
    generate(
      times: MediaTime[],
      onFrame: (frame: AVAssetImageGenerationResult) => void
    ): Promise<void>

    /** Cancels any in-flight generation. Pending entries report `status: 'cancelled'`. */
    cancel(): void

    /** Cancels and releases the underlying generator. Auto-called when the script finishes. */
    dispose(): void
  }

  /**
   * The export preset for `AVAssetExportSession`. Most presets correspond directly to the
   * AVAssetExportPreset* constants from AVFoundation.
   */
  type AVAssetExportPreset =
    | '640x480' | '960x540' | '1280x720' | '1920x1080' | '3840x2160'
    | 'AppleM4A'
    | 'LowQuality' | 'MediumQuality' | 'HighestQuality'
    | 'HEVC1920x1080' | 'HEVC3840x2160' | 'HEVCHighestQuality'
    | 'AppleProRes422LPCM' | 'AppleProRes4444LPCM'

  /** Output container file type for `AVAssetExportSession`. */
  type AVAssetExportFileType = 'mp4' | 'mov' | 'm4a' | 'm4v'

  /** Status of an `AVAssetExportSession`. */
  type AVAssetExportStatus = 'unknown' | 'exporting' | 'completed' | 'failed' | 'cancelled'

  /**
   * High-level transcode / re-encode of an existing `AVAsset`. Wraps iOS `AVAssetExportSession`.
   *
   * Typical usage:
   * ```ts
   * const asset = new AVAsset("input.mov")
   * const session = new AVAssetExportSession(asset, "HEVCHighestQuality")
   * session.outputFileType = "mp4"
   * session.onProgress = p => console.log(`${(p * 100).toFixed(0)}%`)
   * await session.exportTo("/tmp/output.mp4")
   * ```
   */
  class AVAssetExportSession {
    constructor(asset: AVAsset, presetName: AVAssetExportPreset)

    /**
     * Output container type. If unset, the system picks a default based on the preset
     * (e.g. `'mp4'` for HEVC/H.264 video presets, `'m4a'` for `'AppleM4A'`).
     */
    outputFileType?: AVAssetExportFileType

    /** Whether to optimize MOV/MP4 atoms for streaming. Defaults to `true`. */
    shouldOptimizeForNetworkUse: boolean

    /** Current export status, sampled synchronously. */
    readonly status: AVAssetExportStatus

    /** Progress callback fired periodically while exporting. The argument is in the range 0..1. */
    onProgress?: (progress: number) => void

    /** Restrict the export to this time range. By default the whole asset is exported. */
    setTimeRange(range: { start: MediaTime; duration: MediaTime } | null): void

    /**
     * Starts the export to `outputPath`. Resolves on success.
     * Rejects with an `Error('Export cancelled.')` if `cancel()` is called,
     * or with the underlying error otherwise.
     */
    exportTo(outputPath: string): Promise<void>

    /** Cancels an in-flight export. The pending `exportTo` Promise rejects. */
    cancel(): void

    /** Releases the underlying export session. Auto-called on script end. */
    dispose(): void
  }

  /** Status of an `AVAssetReader`. */
  type AVAssetReaderStatus = 'unknown' | 'reading' | 'completed' | 'failed' | 'cancelled'

  /**
   * Pull-style media reader. Add one or more outputs (video / audio) before calling
   * `startReading()`, then pull samples from each output via `copyNextX()`.
   *
   * ```ts
   * const asset = new AVAsset(path)
   * const tracks = await asset.loadTracks("audio")
   * const reader = new AVAssetReader(asset)
   * const out = new AVAssetReaderAudioOutput(tracks)
   * reader.add(out)
   * reader.startReading()
   *
   * while (true) {
   *   const chunk = await out.copyNextSamples()
   *   if (!chunk) break
   *   // process chunk.samples (Float32Array, interleaved)
   * }
   * ```
   */
  class AVAssetReader {
    constructor(asset: AVAsset)

    /**
     * Adds an output before `startReading()`. Returns `false` if the underlying reader
     * cannot accept the output (already started, output already added, etc).
     */
    add(output: AVAssetReaderVideoOutput | AVAssetReaderAudioOutput): boolean

    /** Begins reading. Must be called after `add()` and before any `output.copyNextX()`. */
    startReading(): boolean

    /** Cancels reading. Pending `copyNextX()` calls will yield `null` or rejected promises. */
    cancelReading(): void

    readonly status: AVAssetReaderStatus
    readonly error: string | null

    dispose(): void
  }

  /** Pull video frames as decoded `UIImage`s with presentation times. */
  class AVAssetReaderVideoOutput {
    /**
     * @param track A video track from `asset.loadTracks('video')`.
     * @param options.pixelFormat Output pixel format. Defaults to `'bgra'`. Both values
     *        currently decode to a UIImage; the option is reserved for future expansion.
     */
    constructor(track: AVAssetTrack, options?: { pixelFormat?: 'bgra' | 'rgba' })

    /**
     * Returns the next decoded video frame, or `null` when the stream is exhausted.
     * Rejects if the sample buffer can't be decoded.
     */
    copyNextFrame(): Promise<{ image: UIImage; presentationTime: MediaTime } | null>
  }

  /** Pull audio samples as interleaved Float32 PCM. */
  class AVAssetReaderAudioOutput {
    /**
     * @param tracks One or more audio tracks; multiple tracks are mixed together.
     * @param options.sampleRate Resample to this rate. Defaults to source rate.
     * @param options.channels Down/up-mix to this many channels. Defaults to source.
     */
    constructor(tracks: AVAssetTrack[], options?: {
      sampleRate?: number
      channels?: number
    })

    /**
     * Returns the next chunk of decoded PCM (interleaved Float32), or `null` at end-of-stream.
     * The frame count varies per call — typical is hundreds to thousands of frames.
     */
    copyNextSamples(): Promise<{
      samples: Float32Array       // length === frameCount * channels
      frameCount: number
      sampleRate: number
      channels: number
      presentationTime: MediaTime
    } | null>
  }

  /** Status of an `AVAssetWriter`. */
  type AVAssetWriterStatus = 'unknown' | 'writing' | 'completed' | 'failed' | 'cancelled'

  /**
   * Push-style media writer. Add one or more inputs (video / audio), call `startWriting()`
   * + `startSession(...)`, append samples on each input via `appendVideoFrame` /
   * `appendPCMSamples`, then `markAsFinished()` on each input and `await finishWriting()`.
   *
   * ```ts
   * const writer = new AVAssetWriter("/tmp/out.m4a", "m4a")
   * const input = AVAssetWriterInput.audio({ sampleRate: 44100, channels: 1 })
   * writer.add(input)
   * writer.startWriting()
   * writer.startSession(MediaTime.zero())
   * input.appendPCMSamples(samples, 44100, 1, MediaTime.make({ seconds: 0, preferredTimescale: 44100 }))
   * input.markAsFinished()
   * await writer.finishWriting()
   * ```
   */
  class AVAssetWriter {
    constructor(outputPath: string, fileType: AVAssetExportFileType)

    /** Adds an input before `startWriting()`. Returns `false` if writer can't accept it. */
    add(input: AVAssetWriterInput): boolean

    startWriting(): boolean
    /** Marks the timeline origin; usually `MediaTime.zero()`. */
    startSession(atSourceTime: MediaTime): void

    /** Resolves when the file is fully flushed; rejects on failure / cancel. */
    finishWriting(): Promise<void>
    cancelWriting(): void

    readonly status: AVAssetWriterStatus
    readonly error: string | null

    dispose(): void
  }

  /**
   * A single track input in an `AVAssetWriter`. Created via the static factories
   * `AVAssetWriterInput.video(...)` and `.audio(...)`.
   */
  class AVAssetWriterInput {
    private constructor()

    /**
     * Creates a video input. Caller pushes UIImage frames via `appendVideoFrame`.
     * @param options.width  Frame width in pixels.
     * @param options.height Frame height in pixels.
     * @param options.codec  `'h264'` (default) or `'hevc'`.
     * @param options.bitRate Optional, in bits per second.
     * @param options.frameRate Optional hint for the encoder.
     */
    static video(options: {
      width: number
      height: number
      codec?: 'h264' | 'hevc'
      bitRate?: number
      frameRate?: number
    }): AVAssetWriterInput

    /**
     * Creates an audio input. Caller pushes interleaved Float32 PCM via `appendPCMSamples`.
     * @param options.sampleRate Defaults to 44100.
     * @param options.channels   Defaults to 1.
     * @param options.codec      `'aac'` (default) or `'pcm'`.
     * @param options.bitRate    Only meaningful for AAC.
     */
    static audio(options?: {
      sampleRate?: number
      channels?: number
      codec?: 'aac' | 'pcm'
      bitRate?: number
    }): AVAssetWriterInput

    /** True if the encoder is ready to accept more samples without blocking. */
    readonly isReadyForMoreMediaData: boolean

    /** No more samples will be appended. Call before `AVAssetWriter.finishWriting()`. */
    markAsFinished(): void

    /**
     * Appends a single video frame. Returns `false` if the input is full or finished —
     * caller should `await whenReady()` and retry.
     */
    appendVideoFrame(image: UIImage, presentationTime: MediaTime): boolean

    /**
     * Appends one chunk of interleaved Float32 PCM. `samples.length` must be
     * `frameCount * channels`.
     */
    appendPCMSamples(
      samples: Float32Array,
      sampleRate: number,
      channels: number,
      presentationTime: MediaTime
    ): boolean

    /** Resolves when `isReadyForMoreMediaData` becomes `true` again. */
    whenReady(): Promise<void>
  }

  namespace MediaComposer {
    /**
     * Represents a time range.
     */
    type TimeRange = {
      /**
       * The start time of the time range.
       */
      start: MediaTime
      /**
       * The duration of the time range.
       */
      duration: MediaTime
    }

    /**
     * Represents a fade configuration.
     */
    type FadeConfig = {
      /**
       * The number of seconds to fade in the clip. Defaults to 0.
       */
      fadeInSeconds?: number
      /**
       * The number of seconds to fade out the clip. Defaults to 0.
       */
      fadeOutSeconds?: number
    }

    type DuckingConfig = {
      /**
       * Whether ducking is enabled. Defaults to true.
       */
      enabled?: boolean
      /**
       * External audio volume during voice/dialogue. (0...1). Defaults to 0.25.
       */
      duckedVolume?: number
      /**
       * Seconds to ramp down before a voice segment starts. Defaults to 0.15.
       */
      attackSeconds?: number
      /**
       * Seconds to ramp up after a voice segment ends. Defaults to 0.25.
       */
      releaseSeconds?: number
    }

    /**
     * Represents an export preset.
     */
    type ExportPreset = "640x480" | "960x540" | "1280x720" | "1920x1080" | "3840x2160" | "AppleM4A" | "LowQuality" | "MediumQuality" | "HighestQuality" | "HEVC1920x1080" | "HEVC3840x2160" | "HEVC4320x2160"
      | "HEVC7680x4320" | "MVHEVC960x960" | "MVHEVC1440x1440" | "MVHEVC4320x4320" | "MVHEVC7680x7680"
      | "HEVCHighestQuality" | "AppleProRes422LPCM" | "AppleProRes4444LPCM" | "HEVC1920x1080WithAlpha"
      | "HEVC3840x2160WithAlpha" | "HEVCHighestQualityWithAlpha"

    type VideoClip = {
      /**
       * The video file path.
       */
      videoPath: string
      /**
       * The time range to use from the source video. Defaults to the entire video.
       */
      sourceTimeRange?: TimeRange | null
      /**
       * Whether to keep the original audio from the source video. Defaults to false.
       */
      keepOriginalAudio?: boolean
      /**
       * The fade configuration.
       */
      fade?: FadeConfig | null
    }

    type ImageClip = {
      /**
       * The image file path.
       */
      imagePath: string
      /**
       * The duration of the clip.
       */
      duration: MediaTime
      /**
       * The content mode to handle the image.
       */
      contentMode?: "fit" | "crop"
      /**
       * The background color of the clip.
       */
      backgroundColor?: Color
      /**
       * The fade configuration.
       */
      fade?: FadeConfig | null
    }

    /**
     * Represents a video or image clip.
     */
    type VideoItem = XOR<VideoClip, ImageClip>

    type AudioClip = {
      /**
       * The audio file path.
       */
      path: string
      /**
       * The time range to use from the source audio. Defaults to the entire audio.
       */
      sourceTimeRange?: TimeRange | null
      /**
       * Place this clip at a specific time on the final timeline. If null, clips are appended sequentially after the previous external audio clip.
       */
      at?: MediaTime
      /**
       * Per-clip gain (0...1). Defaults to 1.
       */
      volume?: number
      /**
       * The fade configuration.
       */
      fade?: FadeConfig | null
      /**
       * Whether to loop the audio clip to match the duration of the video. Defaults to false.
       */
      loopToFitVideoDuration?: boolean
    }

    /**
     * Represents a video scale mode.
     *  - `fit`: The video is resized to fit the `renderSize` using the default resizing mode.
     *  - `crop`: The video is resized to fit the `renderSize` using the `crop` resizing mode.
     */
    type VideoScaleMode = 'fit' | 'crop'

    /**
     * Represents a color space policy.
     *  - `keepSource`: Keep the color space of the source video.
     *  - `forceSDR`: Force the color space to SDR.
     */
    type ColorSpacePolicy = 'keepSource' | 'forceSDR'

    type ExportFileType = "mp4" | "mov" | "qta" | "m4v" | "m4a" | "mobile3GPP" | "mobile3GPP2"

    type ExportOptions = {
      /**
       * The size to render the video at. Defaults to 1080x1920.
       */
      renderSize?: Size
      /**
       * The frame rate to use when rendering the video. Defaults to 30.
       */
      frameRate?: number
      /**
       * The color space policy to use when rendering the video. Defaults to `fit`.
       */
      scaleMode?: VideoScaleMode
      /**
       * Global fade for video clips. Per-clip fade overrides it when provided.
       */
      globalVideoFade?: FadeConfig | null
      /**
       * External audio default gain (applied as base before per-clip volume). (0...1). Defaults to 1.
       */
      externalAudioBaseVolume?: number
      /**
       * Duck external audio when video original audio exists.
       */
      ducking?: DuckingConfig
      /**
       * The export preset to use. Defaults to `HighestQuality`.
       */
      presetName?: ExportPreset
      /**
       * The output file type to use. Defaults to `mp4`.
       */
      outputFileType?: ExportFileType
      /**
       * The color space policy to use when rendering the video. Defaults to `forceSDR`.
       */
      colorSpacePolicy?: ColorSpacePolicy
    }

    /**
     * Composes a video and audio timeline and exports it to a file.
     * @param options The options for the export.
     * @param options.exportPath The path to export the video to.
     * @param options.timeline The timeline to export.
     * @param options.timeline.videoItems The video items to include in the timeline, either video clips or image clips.
     * @param options.timeline.audioClips The audio clips to include in the timeline.
     * @param options.exportOptions The export options to use.
     * @param options.overwrite Whether to overwrite the output file if it already exists. Defaults to true.
     * @returns A promise that resolves to an object containing the output path and duration, or rejects with an error.
     */
    function composeAndExport(options: {
      exportPath: string
      timeline: {
        videoItems: VideoItem[]
        audioClips: AudioClip[]
      }
      exportOptions?: ExportOptions
      overwrite?: boolean
    }): Promise<{
      exportPath: string
      duration: MediaTime
    }>
  }

  /** Bind to a mounted AVPlayerView with renderingMode="layer". Keep the source view and player alive. */
  class VideoPictureInPictureController {
    constructor()
    static isSupported(): boolean
    readonly isPossible: boolean
    readonly isActive: boolean
    readonly isSuspended: boolean
    readonly lastError: string | null
    /** Returns whether a request was submitted, not whether PiP started. Invoke from a user action. */
    start(): boolean
    stop(): void
    /** Stops and releases PiP without disposing the AVPlayer. This handle cannot be reused afterwards. */
    dispose(): void
    onStateChanged?: ((state: "willStart" | "didStart" | "willStop" | "didStop" | "failedToStart") => void) | null
    onPossibleChanged?: ((possible: boolean) => void) | null
  }

  /**
   * Use for playing audio or video.
   */
  class AVPlayer {
    /** Allows external video playback; defaults to true. Does not disconnect AirPlay audio.
     * May be set before setSource. External-playback controls require the main App script context.
     */
    allowsExternalPlayback: boolean
    /** Whether this player is in external video playback mode, independently of the audio route. */
    readonly isExternalPlaybackActive: boolean
    /** Automatically use external video playback while an external screen is active. Defaults to false. */
    usesExternalPlaybackWhileExternalScreenIsActive: boolean
    /** External-video scaling. Defaults to resizeAspect. Settings persist across source changes. */
    externalPlaybackVideoGravity: "resize" | "resizeAspect" | "resizeAspectFill"
    /** Changes only; no initial callback. Cleared by dispose. */
    onExternalPlaybackActiveChanged: ((active: boolean) => void) | null


    constructor()
    /**
     * Controls the volume of the AVPlayer.
     * Value ranges from `0.0` (muted) to `1.0` (full volume).
     */
    volume: number
    /**
     * The total duration of the media in seconds.
     * Value will be `0` until the media is fully loaded and ready to play.
     */
    duration: DurationInSeconds
    /**
     * The current playback time of the media in seconds.
     * Can be used to get or set the current position of the playback.
     */
    currentTime: DurationInSeconds
    /**
     * A default rate at which to begin playback.
     */
    defaultRate: number
    /**
     * Controls the playback rate of the media.
     * Value `1.0` is normal speed, values less than `1.0` slow down playback, and values greater than `1.0` speed up playback.
     */
    rate: number
    /**
     * A value that indicates whether playback is in progress, paused indefinitely, or waiting for network conditions to improve.
     */
    readonly timeControlStatus: TimeControlStatus
    /**
     * Controls how many times the media will loop.
     * Set to `0` for no looping, a positive value for a specific number of loops, or a negative value for infinite looping.
     */
    numberOfLoops: number
    /**
     * Sets the media source for playback.
     * @param filePathOrURL The file path or URL to the media resource. This can be either a local file path or a remote URL.
     * @param options The options for the media source.
     * @param options.headers The headers to use when fetching the media source.
     * @returns `true` if the media source is set successfully, otherwise `false`.
     */
    setSource(filePathOrURL: string, options?: {
      headers?: Record<string, string>
    }): boolean
    /**
     * Sets the media source for playback from an existing `AVAsset` instance, sharing the underlying
     * media so any metadata / track info already loaded on the asset is reused.
     * @param asset An `AVAsset` instance constructed beforehand.
     * @returns `true` if the media source is set successfully, otherwise `false`.
     */
    setSource(asset: AVAsset): boolean
    /**
     * Plays the current media.
     * @param atRate The playback rate at which to play the media.
     * @returns `true` if the media starts playing successfully, otherwise `false`.
     */
    play(atRate?: number): boolean
    /**
     * Pauses the current media playback.
     */
    pause(): void
    /**
     * Stops the current media playback and resets to the beginning.
     */
    stop(): void
    /**
     * Releases all resources and removes any observers.
     * Should be called when the player is no longer needed.
     */
    dispose(): void
    /**
     * Callback that is called when the media is ready to play.
     */
    onReadyToPlay?: () => void
    /**
     * Callback that is called when the timeControlStatus changed.
     */
    onTimeControlStatusChanged?: (status: TimeControlStatus) => void
    /**
     * Callback that is called when the media playback has ended.
     */
    onEnded?: () => void
    /**
     * Callback that is called when an error occurs during playback.
     * The callback receives an error message as an argument.
     */
    onError?: (message: string) => void

    /**
     * Loads the metadata for the current media.
     * @returns A promise that resolves to an array of `AVMetadataItem` objects, or `null` if the metadata is not available or you haven't set the media source.
     */
    loadMetadata(): Promise<AVMetadataItem[] | null>

    /**
     * Loads the common metadata for the current media. The common `AVMetadataItem` will provide the `commonKey` property.
     * @returns A promise that resolves to an array of `AVMetadataItem` objects, or `null` if the metadata is not available or you haven't set the media source.
     */
    loadCommonMetadata(): Promise<AVMetadataItem[] | null>
  }

  type AudioFormat =
    | "LinearPCM"
    | "MPEG4AAC"
    | "AppleLossless"
    | "AppleIMA4"
    | "iLBC"
    | "ULaw"

  enum AVAudioQuality {
    min = 0,
    low = 32,
    medium = 64,
    high = 96,
    max = 127
  }

  /**
   * A class that records audio data to a file.
   * 
   *  Use an audio recorder to:
   *  - Record audio from the system’s active input device
   *  - Record for a specified duration or until the user stops recording
   *  - Pause and resume a recording
   */
  class AudioRecorder {
    private constructor()
    /**
     * Creates an audio recorder with settings, it will fail and throw an error if you don't have permission.
     * @param filePath The file system location to record to.
     * @param settins The audio settings to use for the recording.
     */
    static create(filePath: string, settins?: {
      /**
       * An value that represents the format of the audio data.
       */
      format?: AudioFormat
      /**
       * A floating point value that represents the sample rate, in hertz. 8000 to 192000.
       */
      sampleRate?: number
      /**
       * An integer value that represents the number of channels. 1 to 64.
       */
      numberOfChannels?: number
      encoderAudioQuality?: AVAudioQuality
      /**
       * Enables level metering so `averagePower`, `peakPower`, and `onLevelUpdate`
       * report values while recording. Default: `false`.
       */
      meteringEnabled?: boolean
      /**
       * Sampling interval in milliseconds for `onLevelUpdate`. Clamped to `[16, 1000]`.
       * Default: `50`.
       */
      levelUpdateInterval?: number
    }): Promise<AudioRecorder>

    /**
     * A boolean indicating whether the recorder is recording.
     */
    readonly isRecording: boolean

    /**
     * The time, in seconds, since the beginning of the recording.
     */
    readonly currentTime: DurationInSeconds

    /**
     * The current time of the host audio device, in seconds.
     */
    readonly deviceCurrentTime: DurationInSeconds

    /**
     * Records audio starting at a specific time for the indicated duration if given.
     * 
     * @example
     * ```ts
     * function startSynchronizedRecording() {
     *     // Create a time offset relative to the current device time.
     *     let timeOffset = recorderOne.deviceCurrentTime + 0.01
     *     
     *     // Synchronize the recording time of both recorders.
     *     recorderOne.record({ atTime: timeOffset })
     *     recorderTwo.record({ atTime: timeOffset })
     * }
     * ```
     */
    record(options?: {
      /**
       * The time at which to start recording, relative to deviceCurrentTime.
       */
      atTime?: DurationInSeconds
      /**
       * The duration of time to record, in seconds.
       */
      duration?: DurationInSeconds
    }): boolean

    /**
     * Pauses an audio recording.
     */
    pause(): void

    /**
     * Stops recording and closes the audio file.
     */
    stop(): void

    /**
     * Deletes a recorded audio file.
     */
    deleteRecording(): boolean

    /**
     * Should be called when the recorder is no longer needed.
     */
    dispose(): void

    /**
     * Callback that is called when recording finish.
     */
    onFinish?: (success: boolean) => void
    /**
     * Callback that is called when ecorder encode error occured.
     */
    onError?: (message: string) => void

    /**
     * Whether level metering is enabled. Toggle this before `record()` (or
     * pass `meteringEnabled: true` in `create`) so that `averagePower`,
     * `peakPower`, and `onLevelUpdate` report values while recording.
     */
    meteringEnabled: boolean

    /**
     * Sampling interval in milliseconds used by `onLevelUpdate`.
     * Clamped to `[16, 1000]`. Default: `50`.
     */
    levelUpdateInterval: number

    /**
     * Refreshes the meter values. Call before reading `averagePower` /
     * `peakPower` if you do not use `onLevelUpdate`.
     */
    updateMeters(): void

    /**
     * Average power in dBFS for the given channel. Range roughly `[-160, 0]`.
     * Returns `0` when metering is disabled or the recorder is not running.
     * @param channel Zero-based channel index. Defaults to `0`.
     */
    averagePower(channel?: number): number

    /**
     * Peak hold power in dBFS for the given channel.
     * @param channel Zero-based channel index. Defaults to `0`.
     */
    peakPower(channel?: number): number

    /**
     * Fires while recording at `levelUpdateInterval` cadence when
     * `meteringEnabled` is `true`. Stops automatically on `pause()` /
     * `stop()` / `dispose()` and resumes on the next `record()`.
     */
    onLevelUpdate?: (level: {
      /** Average power in dBFS, averaged across channels. */
      averagePower: number
      /** Peak hold power in dBFS, averaged across channels. */
      peakPower: number
      /** Per-channel power values. */
      channels: { average: number; peak: number }[]
      /** `deviceCurrentTime` when the sample was taken, in seconds. */
      timestamp: DurationInSeconds
    }) => void
  }

  namespace AudioCapture {
    /**
     * Sample format used by `onBuffer`.
     * - `float32`: each sample is in `[-1.0, 1.0]`, exposed as a `Float32Array`.
     * - `int16`: each sample is in `[-32768, 32767]`, exposed as an `Int16Array`.
     */
    type Format = 'float32' | 'int16'

    interface Configuration {
      /**
       * Hint for the desired sample rate. v1 does not resample — the actual
       * value is decided by the audio hardware and exposed via the
       * `sampleRate` property after `start()`. Default: `44100`.
       */
      sampleRate?: number
      /**
       * Hint for the desired channel count (`1` mono, `2` stereo). Same caveat
       * as `sampleRate` — the hardware decides. Default: `1`.
       */
      channels?: 1 | 2
      /**
       * Frames per audio tap. Smaller buffers mean more frequent callbacks at
       * lower latency. Range `[256, 8192]`. Default: `1024`
       * (≈ 23 ms at 44.1 kHz).
       */
      bufferSize?: number
      /**
       * Sample format for the `onBuffer.samples` payload. Default: `float32`.
       */
      format?: Format
      /**
       * Optional file system path. When set, raw PCM is written to this file
       * as a 32-bit float WAV (matches the hardware format to avoid
       * conversion). Omit to discard captured audio after analysis.
       *
       * For final-quality encoded recordings (m4a / aac / mp3 / flac / opus),
       * use `AudioRecorder` instead.
       */
      saveTo?: string
    }

    interface BufferFrame {
      /**
       * Interleaved samples. Channels are packed: `[L, R, L, R, ...]` for
       * stereo. Length equals `frames * channels`.
       */
      samples: Float32Array | Int16Array
      /** Sample rate, in Hz. */
      sampleRate: number
      /** Channel count of `samples` (interleaved). */
      channels: number
      /** Number of audio frames in this buffer. */
      frames: number
      /** Capture timestamp in seconds (host time). */
      timestamp: DurationInSeconds
      /** RMS / peak level of this buffer in dBFS. */
      level: { averagePower: number; peakPower: number }
    }

    interface PitchFrame {
      /**
       * Estimated fundamental frequency in Hz. `0` means the analyzer could
       * not lock onto a periodic signal (silence, noise, polyphonic input).
       */
      frequency: number
      /** YIN aperiodicity inverted to a `[0, 1]` confidence score. */
      confidence: number
      /** Note name like `"A4"`, only present when `frequency > 0`. */
      note?: string
      /**
       * Cents offset from the nearest equal-tempered semitone, range
       * `[-50, 50]`. Useful for tuners.
       */
      cents?: number
      /** Capture timestamp in seconds (host time). */
      timestamp: DurationInSeconds
      /** RMS / peak level of the analysis window. */
      level: { averagePower: number; peakPower: number }
    }

    interface LevelFrame {
      /** Average power (dBFS). */
      averagePower: number
      /** Peak hold power (dBFS). */
      peakPower: number
      /** Capture timestamp in seconds (host time). */
      timestamp: DurationInSeconds
    }

    interface PitchConfig {
      /** Lower bound of the pitch search, in Hz. Default `70`. */
      minFrequency?: number
      /** Upper bound of the pitch search, in Hz. Default `1000`. */
      maxFrequency?: number
      /**
       * YIN aperiodicity threshold. Lower = stricter (fewer false positives,
       * more silent frames). Range `(0, 0.5]`. Default `0.15`.
       */
      threshold?: number
      /** How often `onPitch` fires, in Hz. Range `[1, 120]`. Default `30`. */
      emitRate?: number
    }
  }

  /**
   * Real-time microphone capture for waveform / pitch analysis. Unlike
   * `AudioRecorder` (which writes encoded files and only exposes power
   * meters), `AudioCapture` taps the input node and streams raw PCM
   * samples, RMS / peak levels, and YIN-based pitch estimates.
   *
   * Setup the audio session first, e.g.:
   * ```ts
   * await SharedAudioSession.setActive(true)
   * await SharedAudioSession.setCategory("playAndRecord", ["defaultToSpeaker"])
   * ```
   *
   * `AudioCapture` is a superset of `AudioRecorder`'s capabilities for
   * uncompressed audio (it can also write a wav file via `saveTo`), but
   * `AudioRecorder` is still the right choice for compressed final-quality
   * recordings such as `.m4a`. Using both at the same time is **not
   * supported** — they would compete for the same input bus.
   */
  class AudioCapture {
    private constructor()

    /**
     * Requests microphone permission and prepares the engine.
     */
    static create(config?: AudioCapture.Configuration): Promise<AudioCapture>

    /** Whether the engine is currently running. */
    readonly isRunning: boolean

    /** Actual sample rate after `start()` (decided by the hardware). */
    readonly sampleRate: number

    /** Actual channel count after `start()`. */
    readonly channels: number

    /**
     * Starts the audio engine and opens the optional `saveTo` wav file.
     * Returns `false` if no input is available, an error occurs, or
     * permission was not granted.
     */
    start(): boolean

    /** Stops the engine and closes the wav file (if any). */
    stop(): void

    /** Releases all resources. After calling this, the instance is unusable. */
    dispose(): void

    /**
     * Fires with raw PCM frames. Set to `undefined` (or never assign) to
     * disable PCM emission. The samples are a copy — safe to retain.
     */
    onBuffer?: (frame: AudioCapture.BufferFrame) => void

    /**
     * Fires at `bufferEmitRate` Hz. `0` means follow the hardware tap
     * rate (≈ 43 Hz at 1024-frame / 44.1 kHz). Default `0`.
     */
    bufferEmitRate: number

    /**
     * Fires with YIN pitch estimates. Tune via `pitchConfig`.
     */
    onPitch?: (frame: AudioCapture.PitchFrame) => void

    /**
     * Pitch detection parameters. Assigning a partial object merges with
     * the current configuration (default `{ minFrequency: 70,
     * maxFrequency: 1000, threshold: 0.15, emitRate: 30 }`).
     */
    pitchConfig?: AudioCapture.PitchConfig

    /**
     * Lightweight RMS / peak level callback. Cheaper than `onBuffer` when
     * you only need a meter.
     */
    onLevel?: (frame: AudioCapture.LevelFrame) => void

    /** Fires `onLevel` at this rate, in Hz. Default `30`. */
    levelEmitRate: number

    /** Fires when the engine fails to start or encounters a runtime error. */
    onError?: (message: string) => void
  }

  /**
   * The session preset for an `AVCaptureSession`.
   */
  type AVCaptureSessionPreset =
    | "high" | "medium" | "low" | "photo" | "inputPriority"
    | "cif352x288" | "vga640x480"
    | "iFrame960x540" | "iFrame1280x720"
    | "hd1280x720" | "hd1920x1080" | "hd4K3840x2160"

  /**
   * Camera position. `unspecified` is rare and only returned for some
   * external/continuity devices.
   */
  type AVCaptureDevicePosition = "unspecified" | "back" | "front"

  /**
   * Built-in capture device types. Not every device exposes every type;
   * use `AVCaptureDevice.discoverySession({...})` to enumerate what is
   * actually available on the current hardware.
   */
  type AVCaptureDeviceType =
    | "builtInWideAngleCamera"
    | "builtInUltraWideCamera"
    | "builtInTelephotoCamera"
    | "builtInDualCamera"
    | "builtInDualWideCamera"
    | "builtInTripleCamera"
    | "builtInTrueDepthCamera"
    | "builtInLiDARDepthCamera"
    | "continuityCamera"
    | "external"
    | "microphone"

  type AVCaptureFocusMode = "locked" | "autoFocus" | "continuousAutoFocus"
  type AVCaptureExposureMode = "locked" | "autoExpose" | "continuousAutoExposure" | "custom"
  type AVCaptureTorchMode = "off" | "on" | "auto"

  type AVCaptureMediaType = "video" | "audio" | "muxed"

  /** Top-level rectangle helper for capture APIs. */
  type AVCaptureRect = { x: number; y: number; width: number; height: number }

  /**
   * Represents a camera or microphone input on the device. Get one with
   * `AVCaptureDevice.default(...)` or `AVCaptureDevice.discoverySession(...)`.
   *
   * Setters that map to AVFoundation properties guarded by
   * `lockForConfiguration` automatically lock and unlock around the change.
   * For batched changes use `lockForConfiguration()` / `unlockForConfiguration()`.
   */
  class AVCaptureDevice {
    private constructor()

    static default(mediaType: AVCaptureMediaType): AVCaptureDevice | null
    static defaultDevice(
      deviceType: AVCaptureDeviceType,
      mediaType: AVCaptureMediaType,
      position: AVCaptureDevicePosition
    ): AVCaptureDevice | null

    static discoverySession(options: {
      deviceTypes: AVCaptureDeviceType[]
      mediaType: AVCaptureMediaType
      position?: AVCaptureDevicePosition
    }): AVCaptureDevice.DiscoverySession

    readonly uniqueID: string
    readonly modelID: string
    readonly localizedName: string
    readonly position: AVCaptureDevicePosition
    readonly deviceType: AVCaptureDeviceType
    readonly isConnected: boolean

    readonly hasTorch: boolean
    readonly isTorchAvailable: boolean
    readonly torchMode: AVCaptureTorchMode
    setTorchMode(mode: AVCaptureTorchMode): void
    /** Force torch on at the given level (0..1). Throws if unsupported. */
    setTorchModeOn(level: number): void

    readonly minAvailableVideoZoomFactor: number
    readonly maxAvailableVideoZoomFactor: number
    readonly videoZoomFactor: number
    setVideoZoomFactor(factor: number): void
    rampToVideoZoomFactor(factor: number, rate: number): void
    cancelVideoZoomRamp(): void

    readonly focusMode: AVCaptureFocusMode
    readonly focusPointOfInterest: { x: number; y: number }
    readonly isFocusPointOfInterestSupported: boolean
    isFocusModeSupported(mode: AVCaptureFocusMode): boolean
    setFocusMode(mode: AVCaptureFocusMode): void
    setFocusPointOfInterest(point: { x: number; y: number }): void

    readonly exposureMode: AVCaptureExposureMode
    readonly exposurePointOfInterest: { x: number; y: number }
    readonly isExposurePointOfInterestSupported: boolean
    readonly minExposureTargetBias: number
    readonly maxExposureTargetBias: number
    readonly exposureTargetBias: number
    isExposureModeSupported(mode: AVCaptureExposureMode): boolean
    setExposureMode(mode: AVCaptureExposureMode): void
    setExposurePointOfInterest(point: { x: number; y: number }): void
    setExposureTargetBias(ev: number): Promise<void>

    /** Lock the device for an atomic batch of configuration changes. Pair with `unlockForConfiguration()`. */
    lockForConfiguration(): void
    unlockForConfiguration(): void

    /**
     * All capture formats this device can be configured into. Apple guarantees
     * a stable order, and the bridge caches wrapper instances per device — so
     * `device.formats[i] === device.formats[i]` and
     * `device.formats.includes(device.activeFormat)` both hold across calls.
     * Filter with `formats.filter(...)` to pick a 4K / 60fps / spatial / etc.
     * format, then pass it to `setActiveFormat`.
     */
    readonly formats: AVCaptureDeviceFormat[]

    /**
     * The format currently in use. Returns the same wrapper instance as the
     * matching element in `formats`, so identity comparison works.
     */
    readonly activeFormat: AVCaptureDeviceFormat

    /**
     * Switch the active capture format. The format must come from this device's
     * `formats` array; passing one from another device throws. The change is
     * performed inside an automatic configuration lock; for several related
     * changes (format + frame rate + color space) call `lockForConfiguration()`
     * yourself first and `unlockForConfiguration()` after, so the whole batch
     * uses a single lock.
     */
    setActiveFormat(format: AVCaptureDeviceFormat): void

    /**
     * The color space currently in use. One of `"sRGB"`, `"P3_D65"`,
     * `"HLG_BT2020"`, `"appleLog"`, `"appleLog2"`. Pair with `setActiveColorSpace` to change it.
     */
    readonly activeColorSpace: AVCaptureColorSpace

    /**
     * Switch to a different color space. The chosen value must appear in
     * `activeFormat.supportedColorSpaces`; otherwise this throws with a message
     * pointing you at the supported list. Use `appleLog` for grading workflows
     * on devices where the active format supports it.
     */
    setActiveColorSpace(value: AVCaptureColorSpace): void

    /**
     * Current minimum frame duration in seconds. The maximum frame rate the
     * device will produce equals `1 / activeVideoMinFrameDuration`. `0` if the
     * device has not been clamped (it then uses the format's natural range).
     */
    readonly activeVideoMinFrameDuration: number

    /**
     * Clamp the maximum frame rate (shorter duration ⇒ higher fps cap). Pass
     * seconds, e.g. `1 / 60` to cap at 60 fps. Must fall inside one of the
     * `minFrameDuration..maxFrameDuration` ranges advertised by
     * `activeFormat.videoSupportedFrameRateRanges`, or this throws.
     */
    setActiveVideoMinFrameDuration(seconds: number): void

    /**
     * Current maximum frame duration in seconds — the minimum frame rate the
     * device will produce equals `1 / activeVideoMaxFrameDuration`. `0` if
     * unclamped.
     */
    readonly activeVideoMaxFrameDuration: number

    /**
     * Clamp the minimum frame rate (longer duration ⇒ lower fps floor). Pass
     * seconds, e.g. `1 / 24` to floor at 24 fps. Must fall inside one of the
     * `minFrameDuration..maxFrameDuration` ranges on the active format.
     */
    setActiveVideoMaxFrameDuration(seconds: number): void
  }

  namespace AVCaptureDevice {
    class DiscoverySession {
      private constructor()
      readonly devices: AVCaptureDevice[]
    }
  }

  type AVCaptureColorSpace = "sRGB" | "P3_D65" | "HLG_BT2020" | "appleLog" | "appleLog2"

  type AVCaptureAutoFocusSystem = "none" | "contrastDetection" | "phaseDetection"

  /**
   * Static description of one capture mode a device supports — resolution,
   * frame rates, HDR/multi-cam/stabilization/spatial-video flags, etc.
   *
   * Obtain instances via `device.formats` or `device.activeFormat`. The bridge
   * caches wrappers per device so identity comparison
   * (`format === device.activeFormat`) is stable across calls. Never constructed
   * directly from JS.
   *
   * Numeric defaults for non-video formats: `width` / `height` / `fieldOfView`
   * return `0` on audio / metadata formats since they don't have video dimensions.
   */
  class AVCaptureDeviceFormat {
    private constructor()

    /** "video" / "audio" / "depthData" / "metadata" / etc. (raw AVMediaType) */
    readonly mediaType: string

    /** Pixel width from the video format description. `0` for non-video formats. */
    readonly width: number
    /** Pixel height from the video format description. `0` for non-video formats. */
    readonly height: number
    /** Horizontal field of view in degrees. `0` for non-video formats. */
    readonly fieldOfView: number

    readonly videoMaxZoomFactor: number
    readonly videoZoomFactorUpscaleThreshold: number
    /** True when this format uses pixel binning (lower resolution, better low-light). */
    readonly isVideoBinned: boolean

    readonly isHighestPhotoQualitySupported: boolean
    readonly isHighPhotoQualitySupported: boolean

    readonly isVideoHDRSupported: boolean
    /** True if this format works inside an `AVCaptureMultiCamSession`. */
    readonly isMultiCamSupported: boolean

    /** Color spaces this format can record in. Pass any of these to `device.setActiveColorSpace`. */
    readonly supportedColorSpaces: AVCaptureColorSpace[]

    readonly autoFocusSystem: AVCaptureAutoFocusSystem

    /**
     * Frame-rate envelope. Each entry describes one continuous range — pick the
     * range that covers your desired fps then call
     * `device.setActiveVideoMinFrameDuration(...)` / `setActiveVideoMaxFrameDuration(...)`
     * with `1 / desiredFps`. `minFrameDuration` / `maxFrameDuration` are in seconds.
     */
    readonly videoSupportedFrameRateRanges: {
      minFrameRate: number
      maxFrameRate: number
      minFrameDuration: number
      maxFrameDuration: number
    }[]

    /**
     * Query whether this format supports a specific stabilization mode. Use it
     * to filter before setting `movieFileOutput.setVideoStabilizationMode(...)`.
     */
    isVideoStabilizationModeSupported(
      mode: "off" | "standard" | "cinematic" | "cinematicExtended" | "auto"
    ): boolean

    /** True if this format can record spatial video (iPhone 15 Pro+ / iOS 17.2+). */
    readonly isSpatialVideoCaptureSupported: boolean

    /** True if this format can use Center Stage on the front camera. */
    readonly isCenterStageSupported: boolean
    /** True if this format can use Portrait Effect. */
    readonly isPortraitEffectSupported: boolean
    /** True if this format can use Studio Light. */
    readonly isStudioLightSupported: boolean
  }

  /**
   * Camera/microphone input wrapping an `AVCaptureDevice`. You add one of
   * these to a session with `session.addInput(input)`. Constructor throws if
   * the device cannot be opened (busy, missing permission, etc.).
   */
  class AVCaptureDeviceInput {
    constructor(device: AVCaptureDevice)
    readonly device: AVCaptureDevice
  }

  /** A point in normalized (0..1) coordinates. */
  type AVCapturePoint = { x: number; y: number }

  /**
   * A live connection between a capture input and this output. Obtained via
   * `output.connections`; you do not construct it. Most fields are read-only;
   * `isEnabled` can be toggled.
   */
  class AVCaptureConnection {
    protected constructor()
    /** Whether the connection is currently carrying data. */
    readonly isActive: boolean
    /** Enable / disable data flow through this connection. */
    isEnabled: boolean
    /** `true` if the connection is mirroring video (read-only). */
    readonly isVideoMirrored: boolean
    /** Clockwise rotation angle in degrees applied to video (iOS 17+, else 0). */
    readonly videoRotationAngle: number
  }

  /**
   * Base type for capture outputs. You will not construct this directly;
   * use one of the subclasses (PhotoOutput / MovieFileOutput / MetadataOutput).
   */
  class AVCaptureOutput {
    protected constructor()
    /** Live connections feeding this output. */
    readonly connections: AVCaptureConnection[]
    /**
     * Convert a rectangle from this output's coordinate space into the
     * metadata output's normalized (0..1) coordinate space. Pass and receive
     * `{ x, y, width, height }`.
     */
    metadataOutputRectConverted(fromOutputRect: AVCaptureRect): AVCaptureRect
    /**
     * Inverse of `metadataOutputRectConverted` — convert a rectangle from the
     * metadata output's normalized space back into this output's space.
     */
    outputRectConverted(fromMetadataOutputRect: AVCaptureRect): AVCaptureRect
  }

  /**
   * Captures still photos from a session.
   */
  class AVCapturePhotoOutput extends AVCaptureOutput {
    constructor()
    readonly isLivePhotoCaptureSupported: boolean
    isLivePhotoCaptureEnabled: boolean
    maxPhotoQualityPrioritization: "speed" | "balanced" | "quality"

    /**
     * Responsive capture family. Unsupported devices report `*Supported`
     * as `false` and the setters are silent no-ops, so feature-detect via
     * `*Supported` before flipping.
     *
     * `isFastCapturePrioritizationSupported` is gated by Apple on
     * `isResponsiveCaptureEnabled = true` *and*
     * `maxPhotoQualityPrioritization = "quality"` — i.e. responsive is the
     * prerequisite for fast, not the other way around. The bridge handles
     * the ordering for you: turning `fast = true` first turns `responsive`
     * on if it is supported, and turning `responsive = false` first turns
     * `fast` off if it is on. You can flip either from JS in any order.
     */
    readonly isResponsiveCaptureSupported: boolean
    isResponsiveCaptureEnabled: boolean
    readonly isFastCapturePrioritizationSupported: boolean
    isFastCapturePrioritizationEnabled: boolean
    readonly isZeroShutterLagSupported: boolean
    isZeroShutterLagEnabled: boolean
    /**
     * When `true`, the system may deliver a deferred-photo proxy instead of
     * a finalized photo for back-to-back captures. The proxy is an
     * *unfinished* version of the photo; the system finalizes the real
     * photo asynchronously and writes it directly to the Photo Library —
     * **the final image is not delivered through `capturePhoto`**.
     *
     * When the result of `capturePhoto()` has `isDeferredProxy: true`, the
     * `image` is the proxy. To pick up the finalized photo, query the user's
     * Photo Library with PhotoKit.
     */
    readonly isAutoDeferredPhotoDeliverySupported: boolean
    isAutoDeferredPhotoDeliveryEnabled: boolean

    /**
     * Codec types the output can currently produce, as native raw values
     * (e.g. `"hvc1"` for HEVC, `"jpeg"`, `"avc1"` for H.264). Note these are
     * the AVFoundation raw values, not the friendly names accepted by
     * `capturePhoto({ codec })`.
     */
    readonly availablePhotoCodecTypes: string[]
    /** Live Photo video codecs available, as native raw values. */
    readonly availableLivePhotoVideoCodecTypes: string[]
    /** Flash modes supported by the active device. */
    readonly supportedFlashModes: ("off" | "on" | "auto")[]
    /**
     * Maximum photo dimensions (pixels). Setting a value not present in the
     * device's supported set is a silent no-op — query before relying on it.
     */
    maxPhotoDimensions: { width: number; height: number }

    /**
     * Depth / portrait-effects-matte / Apple ProRAW delivery. Unsupported
     * configurations report `*Supported` as `false` and the setters are
     * silent no-ops, so feature-detect via `*Supported` before flipping.
     */
    readonly isDepthDataDeliverySupported: boolean
    isDepthDataDeliveryEnabled: boolean
    readonly isPortraitEffectsMatteDeliverySupported: boolean
    isPortraitEffectsMatteDeliveryEnabled: boolean
    readonly isAppleProRAWSupported: boolean
    isAppleProRAWEnabled: boolean

    capturePhoto(options?: {
      codec?: "hevc" | "jpeg"
      flashMode?: "off" | "on" | "auto"
      /**
       * Path where the still photo's raw bytes should be written.
       * The bridge writes `photo.fileDataRepresentation()` verbatim — all
       * metadata is preserved (EXIF, Apple Maker Note, and crucially the
       * Live Photo asset identifier in Maker Note key 17).
       *
       * **Required** if you want to feed the result into
       * `Photos.saveLivePhoto` — re-encoding via `image.toJPEGData()` strips
       * the asset identifier and PhotoKit then rejects the pairing with
       * `PHPhotosErrorDomain 3302`.
       *
       * If the target file already exists the bridge deletes it first.
       */
      photoFile?: string
      /**
       * Path where the Live Photo `.mov` companion clip should be written.
       * Pass an absolute file path; if a file already exists at that path
       * the bridge deletes it before capture (AVFoundation refuses to write
       * to an existing path).
       *
       * Requires `isLivePhotoCaptureEnabled = true` on the photo output
       * before calling — otherwise the promise rejects immediately.
       *
       * Live Photo capture and `isAutoDeferredPhotoDeliveryEnabled` are
       * effectively mutually exclusive: with deferred on, the system may
       * skip the `.mov` and the result's `livePhotoMovieFileURL` is absent.
       * Turn deferred off if Live Photo is the goal.
       */
      livePhotoMovieFile?: string
      /**
       * Codec for the Live Photo `.mov` companion. Defaults to the system
       * choice (usually HEVC on supported devices). Silently ignored if the
       * device doesn't list it in `availableLivePhotoVideoCodecTypes`.
       */
      livePhotoVideoCodec?: "hevc" | "h264"
    }): Promise<{
      image: UIImage
      metadata: Record<string, any>
      isRawPhoto: boolean
      /**
       * `true` if `isAutoDeferredPhotoDeliveryEnabled` was on and the system
       * chose to defer; the `image` is the deferred-photo proxy, not the
       * finalized photo. Final image is delivered to the Photo Library async.
       * Always `false` otherwise.
       */
      isDeferredProxy: boolean
      /**
       * Absolute path of the still photo's raw bytes, if you passed
       * `photoFile`. Use this (not a re-encoded `image.toJPEGData()`) when
       * feeding the result into `Photos.saveLivePhoto` so the Live Photo
       * asset identifier survives.
       */
      photoFileURL?: string
      /**
       * Absolute path of the Live Photo `.mov` companion clip, if you
       * requested one via `livePhotoMovieFile` and the system actually
       * produced it. Absent for plain photo captures.
       */
      livePhotoMovieFileURL?: string
    }>
  }

  /**
   * Records a movie file. Use this when you want a full custom capture
   * pipeline; for the typical "press record" flow consider `VideoRecorder`
   * which already wraps state, pause/resume, audio session, and orientation.
   */
  /** Video stabilization mode applied to the output's video connection. */
  type AVCaptureVideoStabilizationMode =
    | "off"
    | "standard"
    | "cinematic"
    | "cinematicExtended"
    | "cinematicExtendedEnhanced"
    | "previewOptimized"
    | "lowLatency"
    | "auto"

  class AVCaptureMovieFileOutput extends AVCaptureOutput {
    constructor()
    readonly isRecording: boolean
    /** `true` while recording is paused via `pauseRecording()`. Always `false` below iOS 18. */
    readonly isRecordingPaused: boolean
    /** Maximum recorded duration in seconds. `0` = unlimited. */
    maxRecordedDuration: number
    /** Maximum recorded file size in bytes. `0` = unlimited. */
    maxRecordedFileSize: number
    /** Seconds elapsed in the current recording (`0` when not recording). */
    readonly recordedDuration: number
    /** Bytes written so far in the current recording. */
    readonly recordedFileSize: number
    /** Video codecs available for recording, as native raw values (e.g. `"hvc1"`, `"avc1"`). */
    readonly availableVideoCodecTypes: string[]
    /**
     * Active video stabilization mode currently applied by the system.
     * The system may pick a mode different from the one you requested via
     * `setVideoStabilizationMode` (or `"off"` if unsupported by the active format).
     */
    readonly videoStabilizationMode: AVCaptureVideoStabilizationMode
    /**
     * Set the preferred video stabilization mode on the output's video connection.
     * Returns `true` if the preference was written; the system decides whether
     * to actually activate it based on device + format. Read `videoStabilizationMode`
     * to see the active mode.
     *
     * Throws on unknown modes.
     */
    setVideoStabilizationMode(mode: AVCaptureVideoStabilizationMode): boolean
    /** Resolves with the final output path when recording stops successfully. */
    startRecording(toPath: string): Promise<string>
    stopRecording(): Promise<void>
    /** Pause the current recording. Safe no-op when not recording / already paused / below iOS 18. */
    pauseRecording(): void
    /** Resume a paused recording. Safe no-op when not recording / not paused / below iOS 18. */
    resumeRecording(): void
  }

  /** Object types that an `AVCaptureMetadataOutput` can detect. */
  type AVMetadataObjectType =
    | "qr" | "aztec" | "code128" | "code39" | "code39Mod43"
    | "code93" | "ean13" | "ean8" | "interleaved2of5" | "itf14"
    | "pdf417" | "upce" | "dataMatrix" | "face" | "humanBody"
    | "catBody" | "dogBody" | "salientObject"
    | string

  type AVMetadataObject = {
    type: AVMetadataObjectType
    /** Time of detection in seconds, in the session's clock. */
    time: number
    /** Raw bounding box in normalized (0..1) output coordinates. */
    bounds: AVCaptureRect
    /** Only present for machine-readable code objects (`qr`, barcodes). */
    stringValue?: string
    /**
     * Corner points (normalized 0..1) of a machine-readable code, in the same
     * raw output space as `bounds`. Only present for code objects.
     */
    corners?: AVCapturePoint[]
    /**
     * Coordinates corrected for the video connection's orientation and
     * mirroring (via `transformedMetadataObject`). Use these when overlaying
     * on the displayed preview. Absent if the transform is unavailable.
     */
    transformed?: {
      bounds: AVCaptureRect
      /** Corrected corner points; only for machine-readable code objects. */
      corners?: AVCapturePoint[]
    }
  }

  /**
   * Detects faces, codes, etc. from the live video stream. The most common use
   * is QR / barcode scanning — see the docs site for a copy-pasteable demo.
   */
  class AVCaptureMetadataOutput extends AVCaptureOutput {
    constructor()
    readonly availableMetadataObjectTypes: AVMetadataObjectType[]
    metadataObjectTypes: AVMetadataObjectType[]
    /** Region (normalized 0..1) of the video frame to scan. */
    rectOfInterest: AVCaptureRect
    setMetadataObjectsListener(listener: ((objects: AVMetadataObject[]) => void) | null): void
  }

  // ===== Camera Control (iOS 18+, iPhone 16 hardware Camera Control) =====

  /** Base for any camera control. Will not be constructed directly. */
  class AVCaptureControl {
    protected constructor()
    enabled: boolean
  }

  /**
   * Continuous or stepped slider that surfaces in the iPhone 16 hardware
   * Camera Control (and on-screen). Use `range` for a continuous slider,
   * `step` to make it discrete, or `values` for an explicit value list.
   *
   * `localizedValueFormat` lets you render values like "ƒ%.1f".
   *
   * @available iOS 18.0+
   */
  class AVCaptureSlider extends AVCaptureControl {
    constructor(
      localizedTitle: string,
      symbolName: string,
      options: {
        range?: [number, number]
        step?: number
        values?: number[]
        defaultValue?: number
        localizedValueFormat?: string
        prominentValues?: number[]
        accessibilityIdentifier?: string
      }
    )
    value: number
    prominentValues: number[]
    setActionHandler(handler: ((value: number) => void) | null): void
  }

  /**
   * Index picker control: choose one of a set of localized titles.
   *
   * @available iOS 18.0+
   */
  class AVCaptureIndexPicker extends AVCaptureControl {
    constructor(
      localizedTitle: string,
      symbolName: string,
      options: {
        localizedIndexTitles: string[]
        defaultIndex?: number
        accessibilityIdentifier?: string
      }
    )
    selectedIndex: number
    setActionHandler(handler: ((index: number) => void) | null): void
  }

  /** System-provided zoom slider bound to a device. @available iOS 18.0+ */
  class AVCaptureSystemZoomSlider extends AVCaptureControl {
    constructor(device: AVCaptureDevice, action?: (zoom: number) => void)
  }

  /** System-provided exposure-bias slider bound to a device. @available iOS 18.0+ */
  class AVCaptureSystemExposureBiasSlider extends AVCaptureControl {
    constructor(device: AVCaptureDevice, action?: (bias: number) => void)
  }

  /**
   * Bridges the hardware Camera Control button to your capture pipeline.
   * Without an attached `AVCaptureEventInteraction`, presses on the Camera
   * Control will not dispatch through your delegate. Always pair this with
   * `setControlsDelegate(...)` on the session.
   *
   * @available iOS 18.0+
   */
  class AVCaptureEventInteraction {
    constructor(handler: (phase: "began" | "ended" | "cancelled", kind: "primary" | "secondary") => void)
    isEnabled: boolean
    /** Attach the interaction to the current key window. */
    attach(): void
    /** Detach (and stop receiving events). */
    detach(): void
  }

  /**
   * Callbacks for when the system Camera Control UI shows/hides. All keys are
   * optional. Pass an object literal to `session.setControlsDelegate(...)`.
   */
  type AVCaptureSessionControlsDelegate = {
    didBecomeActive?: () => void
    willEnterFullscreenAppearance?: () => void
    willExitFullscreenAppearance?: () => void
    didBecomeInactive?: () => void
  }

  /**
   * Configures camera capture and coordinates the flow of data between
   * inputs and outputs. Construct with `new AVCaptureSession()`, attach
   * `AVCaptureDeviceInput` + outputs, then call `startRunning()`.
   *
   */
  class AVCaptureSession {
    constructor()

    sessionPreset: AVCaptureSessionPreset
    canSetSessionPreset(preset: AVCaptureSessionPreset): boolean

    readonly isRunning: boolean
    readonly isInterrupted: boolean
    readonly inputs: AVCaptureDeviceInput[]
    readonly outputs: AVCaptureOutput[]

    canAddInput(input: AVCaptureDeviceInput): boolean
    addInput(input: AVCaptureDeviceInput): void
    removeInput(input: AVCaptureDeviceInput): void

    canAddOutput(output: AVCaptureOutput): boolean
    addOutput(output: AVCaptureOutput): void
    removeOutput(output: AVCaptureOutput): void

    /** Run a batch of input/output mutations atomically. */
    configure(block: () => void): void
    beginConfiguration(): void
    commitConfiguration(): void

    /** Resolves once the session has started. */
    startRunning(): Promise<void>
    stopRunning(): Promise<void>

    addRuntimeErrorListener(listener: (message: string) => void): void
    removeRuntimeErrorListener(listener?: (message: string) => void): void
    addInterruptionListener(listener: (event: "began" | "ended", reason: string) => void): void
    removeInterruptionListener(listener?: (event: "began" | "ended", reason: string) => void): void

    // ===== Camera Control =====
    /** `false` on devices without iPhone 16-style Camera Control. */
    readonly supportsControls: boolean
    readonly maxControlsCount: number
    readonly controls: AVCaptureControl[]
    canAddControl(control: AVCaptureControl): boolean
    addControl(control: AVCaptureControl): void
    removeControl(control: AVCaptureControl): void
    setControlsDelegate(delegate: AVCaptureSessionControlsDelegate | null): void

    dispose(): void
  }

  /**
   * Props for `<CaptureVideoPreviewView/>` — the live preview surface for any
   * `AVCaptureSession` you build yourself. For the typical "press record"
   * flow there is also `<VideoRecorderPreviewView/>` which is wired to the
   * built-in `VideoRecorder` singleton.
   *
   * Pass `videoDevice` to enable rotation coordination, otherwise the
   * preview keeps the connection's default orientation.
   */
  type CaptureVideoPreviewViewProps = {
    session: AVCaptureSession
    videoDevice?: AVCaptureDevice
    videoGravity?: 'resize' | 'resizeAspect' | 'resizeAspectFill'
    isVideoMirrored?: boolean
    cornerRadius?: number
    masksToBounds?: boolean
  }

  namespace VideoRecorder {

    /**
     * A type that represents a camera position.
     */
    type CameraPosition = "front" | "back"

    /**
     * A type that represents a camera type.
     */
    type CameraType = "wide" | "ultraWide" | "telephoto" | "trueDepth" | "dual" | "dualWide" | "triple"

    type State = "idle" | "preparing" | "ready" | "recording" | "paused" | "stopping" | "finished" | "failed"

    type SessionPreset = "high" | "medium" | "low" | "cif352x288" | "vga640x480" | "iFrame960x540" | "iFrame1280x720" | "hd1280x720" | "hd1920x1080" | "hd4K3840x2160"

    type VideoCodec = "hevc" | "h264" | "jpeg" | "JPEGXL" | "proRes4444" | "appleProRes4444XQ" | "proRes422" | "proRes422HQ" | "proRes422LT" | "proRes422Proxy" | "proResRAW" | "proResRAWHQ" | "hevcWithAlpha"

    type VideoOrientation = "portrait" | "landscapeLeft" | "landscapeRight"

    /**
     * A type that represents video recorder configuration.
     *  - `camera`: The camera to use for the recording. Defaults to { position: "back" }. If you don't provide the preferredTypes, it will use the default types by camera position.
     * - `frameRate`: The frame rate to use for the recording. Supports 24, 30, 60, 120. Defaults to 30.
     * - `audioEnabled`: A boolean value that indicates whether audio is enabled for the recording. Defaults to true.
     * - `sessionPreset`: The session preset to use for the recording. Defaults to "high".
     * - `videoCodec`: The video codec to use for the recording. Defaults to "hevc".
     * - `videoBitRate`: The video bit rate to use for the recording. Defaults to 5000000.
     * - `orientation`: The orientation to use for the recording. Defaults to "portrait".
     * - `mirrorFrontCamera`: A boolean value that indicates whether the front camera should be mirrored. Defaults to false.
     * - `autoConfigAppAudioSession`: A boolean value that indicates whether the capture session automatically changes settings in the SharedAudioSession. The value of this property defaults to true, causing the capture session to automatically configure the SharedAudioSession for optimal recording. For example, if the capture session uses a device’s rear-facing camera, the system sets the audio session’s microphone and polar pattern for optimal recording of sound from that direction. The audio session’s original state isn’t restored after capture finishes.If you set value to false, your app is responsible for selecting appropriate audio session settings. Recording may fail if the audio session’s settings are incompatible with the capture session.
     */
    type Configuration = {
      camera?: {
        position: CameraPosition
        preferredTypes?: CameraType[]
      }
      frameRate?: number
      audioEnabled?: boolean
      sessionPreset?: SessionPreset
      videoCodec?: VideoCodec
      videoBitRate?: number
      orientation?: VideoOrientation
      mirrorFrontCamera?: boolean
      autoConfigAppAudioSession?: boolean
    }

    /**
     * The current capture session for the video recorder.
     */
    const session: AVCaptureSession

    /**
     * The minimum zoom factor for the video recorder.
     */
    const minZoomFactor: number
    /**
     * The maximum zoom factor for the video recorder.
     */
    const maxZoomFactor: number
    /**
     * The current zoom factor for the video recorder.
     */
    const currentZoomFactor: number
    /**
     * A video zoom factor multiplier to use when displaying zoom information in a user interface.
     * @available iOS 18.0+
     */
    const displayZoomFactor: number
    /**
     * A video zoom factor multiplier to use when displaying zoom information in a user interface.
     * @available iOS 18.0+
     */
    const displayZoomFactorMultiplier: number
    /**
     * A boolean value that indicates whether the current device of the video recorder has a torch.
     */
    const hasTorch: boolean
    /**
     * The current torch mode for the video recorder.
     */
    const torchMode: 'auto' | 'on' | 'off'

    /**
     * A promise that resolves to the current state of the video recorder.
     */
    function getState(): Promise<State>

    /**
     * Add a listener to receive state change notifications.
     * @param listener The listener to add.
     *  - `state`: The new state of the video recorder.
     *  - `details`: Additional details about the state change. When the state is "failed", this parameter contains the error message, and when the state is "finished", this parameter contains the path to the video file.
     */
    function addStateListener(listener: (state: State, details?: string) => void): void
    /**
     * Remove a listener from receiving state change notifications, or remove all listeners.
     * @param listener The listener to remove.
     */
    function removeStateListener(listener?: (state: State, details?: string) => void): void

    /**
     * Prepares the video recorder for recording.
     * @param configuration The configuration for the video recorder.
     * @returns A promise that resolves when the video recorder is ready for recording, or rejects with an error.
     */
    function prepare(configuration?: Configuration): Promise<void>

    /**
     * Starts a video recording, saving it to the specified path.
     * @param toPath The path to save the video recording to.
     * @returns A promise that resolves when the video recording is started, or rejects with an error.
     */
    function start(toPath: string): Promise<void>

    /**
     * Pauses a video recording.
     * @returns A promise that resolves when the video recording is paused, or rejects with an error.
     */
    function pause(): Promise<void>

    /**
     * Resumes a video recording.
     * @returns A promise that resolves when the video recording is resumed, or rejects with an error.
     */
    function resume(): Promise<void>

    /**
     * Cancels a video recording, the file will be deleted.
     * @param options The options for resuming the video recording.
     * @param options.closeSession A boolean value that indicates whether to close the capture session.
     * @returns A promise that resolves when the video recording is canceled.
     */
    function cancel(options?: {
      closeSession?: boolean
    }): Promise<void>

    /**
     * Stops a video recording.
     * @param options The options for resuming the video recording.
     * @param options.closeSession A boolean value that indicates whether to close the capture session.
     * @returns A promise that resolves when the video recording is stopped, or rejects with an error.
     */
    function stop(options?: {
      closeSession?: boolean
    }): Promise<void>

    /**
     * Resets the video recorder, the state will be reset to `idle` and the session will be closed. It's useful when you no longer need the video recorder, and you can restart the video recorder by calling the `prepare` method.
     * @returns A promise that resolves when the video recorder is reset.
     */
    function reset(): Promise<void>

    /**
     * Takes a photo when the video recorder is in the `recording` state.
     * @returns A promise that resolves to the captured image, or null if the video recorder is not in the `recording` state.
     */
    function takePhoto(): Promise<UIImage | null>

    /**
     * Sets the torch mode for the video recorder.
     * @param mode The torch mode to set.
     */
    function setTorchMode(mode: 'auto' | 'off' | 'on'): void

    /**
     * Sets the focus point.
     * @param focusPoint The focus point to set.
     */
    function setFocusPoint(focusPoint: { x: number; y: number }): void

    /**
     * Sets the exposure point.
     * @param focusPoint The exposure point to set.
     */
    function setExposurePoint(focusPoint: { x: number; y: number }): void

    /**
     * Resets the focus point.
     */
    function resetFocus(): void

    /**
     * Resets the exposure point.
     */
    function resetExposure(): void

    /**
     * Sets the zoom factor for the video recorder.
     * @param factor The zoom factor to set.
     */
    function setZoomFactor(factor: number): void

    /**
     * Sets the zoom factor for the video recorder using a ramp.
     * @param toFactor The new magnification factor.
     * @param rate The rate at which to transition to the new magnification factor, specified in powers of two per second.
     */
    function rampZoomFactor(toFactor: number, rate: number): void

    /**
     * Resets the zoom factor for the video recorder.
     */
    function resetZoom(): void
  }

  type SocketIOStatus =
    | "connected"
    | "connecting"
    | "disconnected"
    | "notConnected"
    | "unknown"

  type SocketManagerConfig = {
    /**
     * If given, the WebSocket transport will attempt to use compression.
     */
    compress?: boolean
    /**
     * A dictionary of GET parameters that will be included in the connect url.
     */
    connectParams?: Record<string, any>
    /**
     * An array of cookies that will be sent during the initial connection.
     */
    cookies?: Cookie[]
    /**
     * Any extra HTTP headers that should be sent during the initial connection.
     */
    extraHeaders?: Record<string, string>
    /**
     * If passed true, will cause the client to always create a new engine. Useful for debugging, or when you want to be sure no state from previous engines is being carried over.
     */
    forceNew?: boolean
    /**
     * If passed true, the only transport that will be used will be HTTP long-polling.
     */
    forcePolling?: boolean
    /**
     * If passed true, the only transport that will be used will be WebSockets.
     */
    forceWebsockets?: boolean
    /**
     * If passed true, the WebSocket stream will be configured with the enableSOCKSProxy true.
     */
    enableSOCKSProxy?: boolean
    /**
     * A custom path to socket.io. Only use this if the socket.io server is configured to look for this path.
     */
    path?: string
    /**
     * If passed false, the client will not reconnect when it loses connection. Useful if you want full control over when reconnects happen.
     */
    reconnects?: boolean
    /**
     * The number of times to try and reconnect before giving up. Pass -1 to never give up.
     */
    reconnectAttempts?: number
    /**
     * The minimum number of seconds to wait before reconnect attempts.
     */
    reconnectWait?: number
    /**
     * The maximum number of seconds to wait before reconnect attempts.
     */
    reconnectWaitMax?: number
    /**
     * The randomization factor for calculating reconnect jitter.
     */
    randomizationFactor?: number
    /**
     * Set true if your server is using secure transports.
     */
    secure?: boolean
  }

  /**
   * A SocketManager is responsible for multiplexing multiple namespaces through a single SocketEngineSpec.
   * 
   * Example:
   * ```ts
   * let manager = SocketManager("http://localhost:8080/")
   * let defaultNamespaceSocket = manager.defaultSocket
   * let roomASocket = manager.socket("/roomA")
   * 
   * // defaultNamespaceSocket and roomASocket both share a single connection to the server
   * ```
   * Sockets created through the manager are retained by the manager. So at the very least, a single strong reference to the manager must be maintained to keep sockets alive.
   * To disconnect a socket and remove it from the manager, either call `SocketIOClient.disconnect()` on the socket.
   */
  class SocketManager {
    constructor(url: string, config?: SocketManagerConfig)

    /**
     * The URL of the socket.io server.
     */
    readonly socketURL: string

    /**
     * The status of this manager.
     */
    readonly status: SocketIOStatus

    readonly config: SocketManagerConfig

    readonly forceNew: boolean

    readonly reconnects: boolean

    readonly reconnectWait: number

    readonly reconnectWaitMax: number

    readonly randomizationFactor: number

    /**
     * The socket associated with the default namespace (”/”).
     */
    readonly defaultSocket: SocketIOClient

    /**
     * Returns a SocketIOClient for the given namespace. This socket shares a transport with the manager.
     */
    socket(namespace: string): SocketIOClient

    /**
     * Sets manager specific configs.
     */
    setConfigs(config: SocketManagerConfig): void

    /**
     * Disconnects the manager and all associated sockets.
     */
    disconnect(): void

    /**
     * Tries to reconnect to the server.
     */
    reconnect(): void
  }

  /**
   * Represents a socket.io-client.
   * 
   * Clients are created through a SocketManager, which owns the SocketEngineSpec that controls the connection to the server.
   * 
   * For example:
   * 
   * ```ts
   * // Create a socket for the "/roomA" namespace
   * let socket = manager.socket("/roomA")
   * 
   * // Add some handlers and connect
   * ```
   */
  class SocketIOClient {
    private constructor()
    /**
     * The id of this socket.io connect.
     */
    readonly id: string | null
    /**
     * The status of this client.
     */
    readonly status: SocketIOStatus

    connect(): void

    disconnect(): void

    emit(event: string, data: any): void

    on(
      event: "connect" | "disconnect" | "error" | "ping" | "pong" | "reconnect" | "reconnectAttempt" | "statusChange" | "websocketUpgrade",
      callback: (data: any[], ack: (value?: any) => void) => void
    ): void
    on(event: string, callback: (data: any[], ack: (value?: any) => void) => void): void
  }

  /**
   * Represents an SSH authentication method.
   * This class provides static methods to create various types of SSH authentication methods, such as password-based and private key-based authentication.
   */
  class SSHAuthenticationMethod {
    private constructor()
    /**
     * Creates a password based authentication method.
     * @param username The username to authenticate with.
     * @param password The password to authenticate with.
     */
    static passwordBased(username: string, password: string): SSHAuthenticationMethod
    /**
     * Creates an RSA private key based authentication method.
     * @param username The username to authenticate with.
     * @param sshRsa The RSA private key in OpenSSH format.
     * @param decryptionKey An optional decryption key for the private key, if it is encrypted.
     * @returns An SSHAuthenticationMethod instance
     */
    static rsa(username: string, sshRsa: Data, decryptionKey?: Data): SSHAuthenticationMethod | null
    static ed25519(username: string, sshEd25519: Data, decryptionKey?: Data): SSHAuthenticationMethod | null
    static p256(username: string, pemRepresentation: string): SSHAuthenticationMethod | null
    static p384(username: string, pemRepresentation: string): SSHAuthenticationMethod | null
    static p521(username: string, pemRepresentation: string): SSHAuthenticationMethod | null
  }

  /**
   * Represents a TTY Stdin Writer.
   * This class provides methods to write data to the TTY stdin and change the terminal size.
   */
  class TTYStdinWriter {
    private constructor()

    /**
     * Writes data to the TTY stdin.
     * @param data The data to write to the TTY stdin.
     * @returns A promise that resolves when the data has been written.
     */
    write(data: string): Promise<void>

    /**
     * Changes the size of the TTY terminal.
     * @param options An object containing the new size of the terminal.
     * @param options.cols The number of columns in the terminal.
     * @param options.rows The number of rows in the terminal.
     * @param options.pixelWidth The pixel width of the terminal.
     * @param options.pixelHeight The pixel height of the terminal.
     * @returns A promise that resolves when the terminal size has been changed.
     */
    changeSize(options: {
      cols: number
      rows: number
      pixelWidth: number
      pixelHeight: number
    }): Promise<void>
  }

  /**
   * Represents an SFTP file.
   */
  class SFTPFile {
    private constructor()
    /**
     * True if the file is still open, false otherwise.
     */
    readonly isActive: boolean

    /**
     * Reads the attributes of the file.
     * @returns A promise that resolves to an object containing the attributes of the file. Throws an error if the operation fails.
     */
    readAttributes(): Promise<{
      size?: number
      userId?: number
      groupId?: number
      accessTime?: Date
      modificationTime?: Date
      permissions?: number
    }>

    /**
     * Reads data from the file.
     * @param options An object containing options for reading the file.
     * @param options.from The offset to start reading from. Defaults to 0.
     * @param options.length The number of bytes to read. Defaults to the end of the file.
     * @returns A promise that resolves to the data read from the file. Throws an error if the operation fails.
     */
    read(options?: {
      from?: number
      length?: number
    }): Promise<Data>

    /**
     * Reads all data from the file.
     * @returns A promise that resolves to the data read from the file. Throws an error if the operation fails.
     */
    readAll(): Promise<Data>
    /**
     * Writes data to the file.
     * @param data The data to write to the file.
     * @param at The offset to start writing at.
     * @returns A promise that resolves when the data has been written. Throws an error if the operation fails.
     */
    write(data: Data, at?: number): Promise<void>
    /**
     * Closes the file.
     */
    close(): Promise<void>
  }

  /**
   * Represents a set of flags that can be used when opening an SFTP file.
   */
  type SFTPOpenFileFlags = "write" | "append" | "create" | "truncate" | "read" | "forceCreate"

  /**
   * Represents an SFTP client that allows you to interact with an SFTP server.
   * This class provides methods to perform various file operations such as reading directories, creating directories, reading and writing files, and more.
   */
  class SFTPClient {
    private constructor()
    /**
     * True if the SFTP connection is still open, false otherwise.
     */
    readonly isActive: boolean

    /**
     * Closes the SFTP connection.
     */
    close(): Promise<void>

    /**
     * Reads the contents of a directory at the specified path.
     * @param atPath The path to the directory to read.
     * @returns A promise that resolves to an array of directory entries.
     */
    readDirectory(atPath: string): Promise<{
      filename: string
      longname: string
      attributes: {
        size?: number
        userId?: number
        groupId?: number
        accessTime?: Date
        modificationTime?: Date
        permissions?: number
      }
    }[]>

    /**
     * Creates a directory at the specified path.
     * @param atPath The path where the directory should be created.
     * @returns A promise that resolves when the directory is successfully created, or rejects with an error if the directory creation fails.
     */
    createDirectory(atPath: string): Promise<void>

    /**
     * Removes a directory at the specified path.
     * @param atPath The path of the directory to remove.
     * @returns A promise that resolves when the directory is successfully removed, or rejects with an error if the directory removal fails.
     */
    removeDirectory(atPath: string): Promise<void>

    /**
     * Renames a file or directory from oldPath to newPath.
     * @param oldPath The current path of the file or directory to rename.
     * @param newPath The new path for the file or directory.
     * @returns A promise that resolves when the rename operation is successful, or rejects with an error if the rename fails.
     */
    rename(oldPath: string, newPath: string): Promise<void>

    /**
     * Gets the attributes of a file or directory at the specified path.
     * @param atPath The path to the file or directory whose attributes are to be retrieved.
     * @returns A promise that resolves to an object containing the attributes of the file or directory, such as size, userId, groupId, accessTime, modificationTime, and permissions. Or rejects with an error if the attributes cannot be retrieved.
     */
    getAttributes(atPath: string): Promise<{
      size?: number
      userId?: number
      groupId?: number
      accessTime?: Date
      modificationTime?: Date
      permissions?: number
    }>

    /**
     * Opens a file at the specified path with the specified flags.
     * @param filePath The path to the file to open.
     * @param flags The flags to use when opening the file.
     * @returns A promise that resolves to an SFTPFile object representing the opened file. Or rejects with an error if the file cannot be opened.
     */
    openFile(filePath: string, flags: SFTPOpenFileFlags | SFTPOpenFileFlags[]): Promise<SFTPFile>

    /**
     * Removes a file at the specified path.
     * @param atPath The path of the file to remove.
     * @returns A promise that resolves when the file is successfully removed, or rejects with an error if the file removal fails.
     */
    remove(atPath: string): Promise<void>

    /**
     * Removes a file at the specified path.
     * @param atPath The path of the file to remove.
     * @returns A promise that resolves when the file is successfully removed, or rejects with an error if the file removal fails.
     */
    getRealPath(atPath: string): Promise<string>
  }

  /**
   * Represents an SSH client that allows you to connect to an SSH server and execute commands.
   * This class provides methods for connecting to the server, executing commands, and managing the SSH session.
   */
  class SSHClient {
    private constructor()
    /**
     * Connects to an SSH server using the provided options.
     * @param options The options for connecting to the SSH server.
     * @param options.host The hostname or IP address of the SSH server.
     * @param options.port The port number of the SSH server. Defaults to 22.
     * @param options.authenticationMethod The SSHAuthenticationMethod to use for authentication.
     * @param options.trustedHostKeys An optional array of trusted host keys. If provided, the client will verify the server's host key against this list.
     * @param options.reconnect An optional string that specifies the reconnection behavior. Can be "never", "always", or "once". Defaults to "never".
     * @returns A promise that resolves to an SSHClient instance if the connection is successful, or rejects with an error if the connection fails.
     */
    static connect(options: {
      host: string
      port?: number
      authenticationMethod: SSHAuthenticationMethod
      trustedHostKeys?: string[]
      reconnect?: "never" | "always" | "once"
    }): Promise<SSHClient>

    /**
     * The disconnect callback function that is called when the SSH connection is disconnected.
     */
    onDisconnect: (() => void) | null

    /**
     * Executes a command on the SSH server.
     *
     * Output decoding is controlled by `options.encoding`:
     * - `"utf8"` (default): lossy UTF-8 decode. Invalid bytes are replaced with U+FFFD.
     *   Note: a decoded string can still contain NUL (` `) or other control characters
     *   that survive lossy decoding. Passing such a string onward through serialization layers
     *   (e.g. returning it from `Script.exit(...)`) may truncate or corrupt it. For commands whose
     *   output may contain such bytes, prefer `"binary"` and sanitize the bytes yourself.
     * - `"ascii"`: lossy ASCII decode.
     * - `"binary"`: returns raw bytes as `Data`, no decoding. Use this for commands whose
     *   output may contain binary or terminal control characters (e.g. `softwareupdate -l`,
     *   commands that emit `\r` progress bars or ANSI escapes). You can then post-process
     *   the bytes yourself (strip control chars, decode with a different encoding, etc.).
     *
     * @param command The command to execute on the SSH server.
     * @param options An optional object containing additional options for the command execution.
     * @param options.maxResponseSize The maximum size of the response to return. Defaults to no limit.
     * @param options.includeStderr A boolean value that indicates whether to include the standard error output in the response. Defaults to false.
     * @param options.inShell A boolean value that indicates whether to execute the command in a shell. Defaults to false.
     * @param options.encoding How to decode the command output. Defaults to `"utf8"`.
     * @returns A promise that resolves to the command output. Returns `string` when `encoding` is `"utf8"` or `"ascii"`, `Data` when `encoding` is `"binary"`.
     * @throws Error if the command execution fails or if the SSH connection is not established.
     */
    executeCommand(command: string, options: {
      maxResponseSize?: number
      includeStderr?: boolean
      inShell?: boolean
      encoding: "binary"
    }): Promise<Data>
    executeCommand(command: string, options?: {
      maxResponseSize?: number
      includeStderr?: boolean
      inShell?: boolean
      encoding?: "utf8" | "ascii"
    }): Promise<string>

    /**
     * Executes a command on the SSH server and streams the output.
     *
     * Note: `onOutput` runs on the JavaScript main thread. Keep it fast — heavy work
     * inside the callback will block UI updates and slow down stream consumption.
     *
     * @param command The command to execute on the SSH server.
     * @param onOutput A callback function that is called for each chunk of output from the command. The function receives the output data and a boolean indicating whether it is standard error output. Return `true` to continue receiving output, or `false` to stop the stream.
     * @param options An optional object containing additional options for the command execution.
     * @returns A promise that resolves when the command execution is complete, or rejects with an error if the command execution fails.
     */
    executeCommandStream(command: string, onOutput: (data: Data, isStderr: boolean) => boolean, options?: {
      inShell?: boolean
    }): Promise<void>

    /**
     * Opens a pseudo-terminal (PTY) session on the SSH server.
     *
     * Note: `onOutput` runs on the JavaScript main thread. Keep it fast — heavy work
     * inside the callback will block UI updates and slow down stream consumption.
     *
     * @param options An object containing options for the PTY session.
     * @param options.wantReply A boolean value that indicates whether to wait for a reply from the server. Defaults to true.
     * @param options.term The terminal type to use for the PTY session. Defaults to "xterm".
     * @param options.terminalCharacterWidth The character width of the terminal. Defaults to 80.
     * @param options.terminalRowHeight The row height of the terminal. Defaults to 24.
     * @param options.terminalPixelWidth The pixel width of the terminal. Defaults to 0.
     * @param options.terminalPixelHeight The pixel height of the terminal. Defaults to 0.
     * @param options.echo Whether the terminal echoes local input. Defaults to `true`. Set to `false` to disable local echo (e.g. interactive password prompts).
     * @param options.onOutput A callback function that is called for each chunk of output from the PTY session. The function receives the output data and a boolean indicating whether it is standard error output. Return `true` to continue receiving output, or `false` to stop the stream.
     * @param options.onError An optional callback function that is called when an error occurs after the PTY session has started streaming. The function receives the error message as a string. Errors thrown before the session is established cause the returned promise to reject instead.
     * @param options.onClose An optional callback function that is called when the output stream ends naturally (e.g. the server closes the session). It is not called when you stop the stream yourself by returning `false` from `onOutput`, nor when an error occurs (use `onError` for that).
     * @returns A promise that resolves to a TTYStdinWriter instance if the PTY session is successfully opened, or rejects with an error if the PTY session fails to open.
     */
    withPTY(optoins: {
      wantReply?: boolean
      term?: string
      terminalCharacterWidth?: number
      terminalRowHeight?: number
      terminalPixelWidth?: number
      terminalPixelHeight?: number
      echo?: boolean
      onOutput: (data: Data, isStderr: boolean) => boolean
      onError?: (error: string) => void
      onClose?: () => void
    }): Promise<TTYStdinWriter>

    /**
     * Creates a TTY session and executes the provided closure with input/output streams.
     *
     * Note: `onOutput` runs on the JavaScript main thread. Keep it fast — heavy work
     * inside the callback will block UI updates and slow down stream consumption.
     *
     * @param options An object containing options for the TTY session.
     * @param options.onOutput A callback function that is called for each chunk of output from the TTY session. The function receives the output data and a boolean indicating whether it is standard error output. Return `true` to continue receiving output, or `false` to stop the stream.
     * @param options.onError An optional callback function that is called when an error occurs after the TTY session has started streaming. The function receives the error message as a string. Errors thrown before the session is established cause the returned promise to reject instead.
     * @param options.onClose An optional callback function that is called when the output stream ends naturally (e.g. the server closes the session). It is not called when you stop the stream yourself by returning `false` from `onOutput`, nor when an error occurs (use `onError` for that).
     * @returns A promise that resolves to a TTYStdinWriter instance if the TTY session is successfully created, or rejects with an error if the TTY session fails to open.
     */
    withTTY(options: {
      onOutput: (data: Data, isStderr: boolean) => boolean
      onError?: (error: string) => void
      onClose?: () => void
    }): Promise<TTYStdinWriter>

    /**
     * Opens an SFTP session on the SSH server.
     * @returns A promise that resolves to an SFTPClient instance if the SFTP session is successfully opened, or rejects with an error if the SFTP session fails to open.
     */
    openSFTP(): Promise<SFTPClient>

    /**
     * Jumps to a remote host using the provided SSH authentication method.
     * @param options An object containing options for the SSH jump connection.
     * @param options.host The hostname or IP address of the remote host to jump to.
     * @param options.port The port number of the remote host. Defaults to 22.
     * @param options.authenticationMethod The SSHAuthenticationMethod to use for authentication.
     * @param options.trustedHostKeys An optional array of trusted host keys. If provided, the client will verify the server's host key against this list.
     * @returns A promise that resolves to an SSHClient instance if the jump connection is successful, or rejects with an error if the jump connection fails.
     */
    jump(options: {
      host: string
      port?: number
      authenticationMethod: SSHAuthenticationMethod
      trustedHostKeys?: string[]
    }): Promise<SSHClient>

    /**
     * Closes the SSH connection.
     * This method should be called when the SSH client is no longer needed to release resources.
     * @returns A promise that resolves when the SSH connection is successfully closed.
     */
    close(): Promise<void>
  }

  /**
   * JWT signing and verification algorithm names.
   */
  type JWTAlgorithm =
    | "HS256" | "HS384" | "HS512"
    | "RS256" | "RS384" | "RS512"
    | "PS256" | "PS384" | "PS512"
    | "ES256" | "ES384" | "ES512"
    | "EdDSA"

  type JWTAudience = string | string[]

  type JWTKeyInput = string | Data

  type JWTHeader = {
    alg: JWTAlgorithm
    typ?: "JWT"
    kid?: string
    [key: string]: any
  }

  type JWTPayload = Record<string, any> & {
    iss?: string
    sub?: string
    aud?: JWTAudience
    exp?: number
    nbf?: number
    iat?: number
    jti?: string
  }

  /**
   * Optional values to inject standard claims and custom header fields when signing.
   * Time-related values use **seconds**.
   */
  type JWTSignOptions = {
    algorithm?: JWTAlgorithm
    header?: Partial<JWTHeader>
    issuer?: string
    subject?: string
    audience?: JWTAudience
    expiresIn?: number
    notBefore?: number
    issuedAt?: number
    jwtID?: string
  }

  /**
   * Verification options for claim validation.
   * Time-related values use **seconds**.
   */
  type JWTVerifyOptions = {
    algorithm?: JWTAlgorithm | JWTAlgorithm[]
    issuer?: string
    subject?: string
    audience?: JWTAudience
    clockTolerance?: number
    now?: number
  }

  type JWTDecodedResult = {
    header: JWTHeader
    payload: JWTPayload
    signature: string
    signingInput: string
  }

  type JWTVerifiedResult = {
    header: JWTHeader
    payload: JWTPayload
  }

  /**
   * JSON Web Token helper for signing, verifying, and decoding JWT strings.
   *
   * Supported algorithms:
   * - HMAC: `HS256`, `HS384`, `HS512`
   * - RSA PKCS#1 v1.5: `RS256`, `RS384`, `RS512`
   * - RSA-PSS: `PS256`, `PS384`, `PS512`
   * - ECDSA: `ES256`, `ES384`, `ES512`
   * - EdDSA: `EdDSA`
   *
   * For RSA/ECDSA, `privateKey` and `publicKey` are usually PEM strings.
   * For EdDSA, both raw/base64url and PEM are supported.
   *
   * @example
   * ```ts
   * const jwt = new JWT({
   *   algorithm: "HS256",
   *   secret: "my-secret"
   * })
   *
   * const token = jwt.sign({ userId: "u_123" }, {
   *   issuer: "Scripting",
   *   audience: ["app", "web"],
   *   expiresIn: 3600
   * })
   *
   * const verified = jwt.verify(token, {
   *   issuer: "Scripting",
   *   audience: "app",
   *   clockTolerance: 5
   * })
   *
   * console.log(verified.header.alg)   // HS256
   * console.log(verified.payload.userId)
   * ```
   *
   * @example
   * ```ts
   * // Decode only (no signature verification)
   * const decoded = jwt.decode(token)
   * console.log(decoded.header)
   * console.log(decoded.payload)
   * ```
   */
  class JWT {
    /**
     * Create a JWT helper instance.
     * @param options.algorithm Default algorithm used by `sign` when omitted from sign options.
     * @param options.secret Secret key for `HS*` algorithms.
     * @param options.privateKey Private key for signing with `RS*`, `PS*`, `ES*`, `EdDSA`.
     * @param options.publicKey Public key for verifying with `RS*`, `PS*`, `ES*`, `EdDSA`.
     * @param options.passphrase Optional passphrase field reserved for encrypted-key workflows.
     * @param options.kid Optional key id written into JWT header as `kid`.
     */
    constructor(options?: {
      algorithm?: JWTAlgorithm
      secret?: JWTKeyInput
      privateKey?: JWTKeyInput
      publicKey?: JWTKeyInput
      passphrase?: string
      kid?: string
    })

    /**
     * Sign payload and return a JWT string.
     * @throws Error when key/algorithm/options are invalid.
     */
    sign(payload: JWTPayload, options?: JWTSignOptions): string

    /**
     * Verify JWT and return decoded header/payload.
     * @throws Error when signature or claims are invalid.
     */
    verify(token: string, options?: JWTVerifyOptions): JWTVerifiedResult

    /**
     * Decode JWT without verifying signature.
     * @throws Error when token format is invalid.
     */
    decode(token: string): JWTDecodedResult
  }

  /**
   * The Rime input-method engine, available in the main app and the keyboard
   * extension. The engine is shared across all scripts in the same process.
   *
   * Typical lifecycle in a keyboard script:
   *
   * ```ts
   * await Rime.setup()
   * await Rime.deploy()      // call once after importing/changing schemas
   * const s = new Rime.Session()
   * try {
   *   if (!s.processKey(charCode)) CustomKeyboard.insertText(text)
   *   if (s.context?.preedit) CustomKeyboard.setMarkedText(s.context.preedit, 0, 0)
   *   // ... render s.context.menu.candidates, call s.selectCandidate(i) on tap
   * } finally {
   *   s.close()              // release the session promptly
   * }
   * ```
   */
  namespace Rime {
    /**
     * A single candidate produced by the Rime input-method engine.
     */
    type Candidate = {
      /** Candidate text to commit, e.g. "我". */
      text: string
      /** Optional comment shown alongside the candidate (e.g. tone hint). */
      comment: string | null
    }

    /**
     * Schema entry exposed by `Rime.listSchemas()`.
     */
    type Schema = {
      /** Schema identifier, e.g. "luna_pinyin". */
      id: string
      /** Human-friendly schema name, e.g. "朙月拼音". */
      name: string
    }

    /**
     * Current candidate menu derived from a session's composition.
     */
    type Menu = {
      /** Zero-based page number. */
      pageNo: number
      /** Number of candidates per page. */
      pageSize: number
      /** True when no more candidates are available after this page. */
      isLastPage: boolean
      /** Index of the highlighted candidate on the current page (0-based). */
      highlightedIndex: number
      /** Candidates on the current page. */
      candidates: Candidate[]
    }

    /**
     * Snapshot of the current composition + candidate menu.
     */
    type Context = {
      /** Composition text shown above the candidate bar. Null when idle. */
      preedit: string | null
      /** Caret position within `preedit`. */
      cursorPos: number
      /** Selection start within `preedit`. */
      selectionStart: number
      /** Selection end within `preedit`. */
      selectionEnd: number
      /** Optional preview of what would commit if the user confirms now. */
      commitTextPreview?: string
      /** Optional selection-key string defined by the schema (e.g. "1234567890"). */
      selectKeys?: string
      /** Optional per-candidate labels (parallel to `menu.candidates`). */
      selectLabels?: string[]
      /** Candidate menu; null when there are no candidates. */
      menu: Menu | null
    }

    /**
     * Engine status flags for a session (schema + input-mode toggles).
     */
    type Status = {
      schemaId: string | null
      schemaName: string | null
      /** True if the session has been disabled. */
      isDisabled: boolean
      /** True if the user is mid-composition. */
      isComposing: boolean
      /** True if ASCII direct-input mode is on (English passthrough). */
      isAsciiMode: boolean
      /** True if half/full-shape is full. */
      isFullShape: boolean
      /** True if simplified-Chinese output is active. */
      isSimplified: boolean
      /** True if traditional-Chinese output is active. */
      isTraditional: boolean
      /** True if ASCII punctuation is forced. */
      isAsciiPunct: boolean
    }

    /**
     * Notification event delivered to `Rime.onNotification`.
     *
     * Fired on the JS main thread; subscribers should be cheap. To support
     * multiple subscribers, fan-out from a single handler in JavaScript:
     *
     * ```ts
     * const subs: Array<(e: Rime.Event) => void> = []
     * Rime.onNotification = (e) => subs.forEach(s => s(e))
     * ```
     */
    type Event =
      | { type: "deployStart" | "deploySuccess" | "deployFailure"; sessionId: number }
      | { type: "schemaChanged"; sessionId: number; schemaId: string; schemaName?: string }
      | { type: "optionChanged"; sessionId: number; option: string; enabled: boolean }
      | { type: "other"; sessionId: number; raw: { type: string; value: string } }

    /** Engine version string, e.g. "1.16.1". */
    const version: string

    /** Whether `Rime.setup()` has succeeded in this process. */
    const isSetUp: boolean

    /** True while a deploy/maintenance pass is running. */
    const isDeploying: boolean

    /**
     * Path to the shared data directory (read-only resources such as
     * schemas and dictionaries). Defaults to the app group's
     * `Rime/shared/` directory; resolves to a final value after `setup()`.
     */
    const sharedDataDir: string

    /**
     * Path to the user data directory (user dictionaries, build cache).
     * Defaults to the app group's `Rime/user/` directory.
     */
    const userDataDir: string

    /**
     * Single notification handler. Assign `null` to detach.
     *
     * Fires on the JS main thread for engine events such as deploy
     * start/success/failure, schema change, and option toggles.
     */
    let onNotification: ((event: Event) => void) | null

    /**
     * Initialize the Rime engine. Must be called once before any other
     * `Rime.*` API. Subsequent calls in the same process are no-ops and
     * resolve successfully.
     *
     * @param options.sharedDataDir Override the shared data directory.
     * @param options.userDataDir Override the user data directory.
     * @param options.appName Log identifier passed to the engine.
     */
    function setup(options?: {
      sharedDataDir?: string
      userDataDir?: string
      appName?: string
    }): Promise<void>

    /**
     * Recompile schemas and rebuild user dictionaries when needed.
     * Call this after importing or modifying schema/dict files.
     *
     * @param options.fullCheck Force a full rebuild even if up-to-date.
     */
    function deploy(options?: { fullCheck?: boolean }): Promise<void>

    /** Enumerate all deployed input schemas. */
    function listSchemas(): Promise<Schema[]>

    /**
     * Currently selected schema. Reads from a process-internal session,
     * so reflects the engine-wide default rather than any specific session.
     * Returns `null` when no schema is active yet.
     */
    function getCurrentSchema(): Schema | null

    /**
     * Switch the engine-wide default schema. New sessions created after
     * this call inherit the selection; existing sessions are unaffected
     * unless you call `session.selectSchema(id)` on them.
     */
    function selectSchema(schemaId: string): Promise<void>

    /**
     * Engine-wide option flags (e.g. `"ascii_mode"`, `"full_shape"`).
     * Internally bound to a shared session; new sessions inherit defaults
     * defined by the schema. For per-session overrides, use
     * `session.setOption(...)` instead.
     */
    function getOption(name: string): boolean
    function setOption(name: string, value: boolean): void
    function getProperty(name: string): string | null
    function setProperty(name: string, value: string): void

    /**
     * One input-method session. Each `new Rime.Session()` is independent;
     * call `session.close()` to release it as soon as the session is done.
     * Closed sessions become no-ops (methods return `false`/`null`).
     */
    class Session {
      /**
       * Create a new session. Throws if the engine is not set up.
       */
      constructor()

      /** Underlying session id (non-zero); `0` after `close()`. */
      readonly id: number

      /** True once `close()` has been called (idempotent). */
      readonly closed: boolean

      /**
       * Current composition + candidate menu, or `null` when idle.
       * A fresh snapshot is fetched on every access.
       */
      readonly context: Context | null

      /**
       * Pending commit text from the engine, if any. Reading drains the
       * pending commit; call once per `processKey` cycle.
       */
      readonly commit: string | null

      /** Engine status flags for this session. */
      readonly status: Status | null

      /** Convenience: `{id, name}` derived from `status`. */
      readonly currentSchema: Schema | null

      /**
       * Feed a key event to the engine. Returns `true` if the engine
       * consumed it (you should not insert the corresponding character
       * into the host text field).
       *
       * @param keyCode X11 keysym value (e.g. `'w'.charCodeAt(0)` is `0x77`).
       * @param modifiers Optional bitmask (X11 conventions). Defaults to `0`.
       */
      processKey(keyCode: number, modifiers?: number): boolean

      /**
       * Force-commit the current composition. Returns the committed text
       * wrapped in `{text}`, or `null` when there was nothing to commit.
       */
      commitComposition(): { text: string | null } | null

      /** Discard the current composition without committing. */
      clearComposition(): void

      /**
       * Pick a candidate by its absolute index in the full menu (0-based).
       */
      selectCandidate(index: number): boolean

      /**
       * Pick a candidate by its 0-based index on the current page.
       */
      selectCandidateOnCurrentPage(index: number): boolean

      /** Switch this session to a different schema. */
      selectSchema(schemaId: string): boolean

      /** Per-session option flags. */
      setOption(name: string, value: boolean): void
      getOption(name: string): boolean
      setProperty(name: string, value: string): void
      getProperty(name: string): string | null

      /**
       * Release the session immediately. After this call, all methods
       * become no-ops and `closed` is `true`. Safe to call multiple times.
       */
      close(): void
    }
  }

  /**
   * This interface represents an OAuth2 credential object that contains the necessary tokens and metadata for OAuth2 authentication.
   * It is used to store the OAuth tokens and other related information after a successful authorization.
   */
  type OAuthCredential = {
    /**
     * The OAuth2 access token used to authenticate requests to the OAuth2 provider.
     * This token is typically used to access protected resources on behalf of the user.
     */
    oauthToken: string
    /**
     * The OAuth2 token secret used to sign requests to the OAuth2 provider.
     * This secret is used to verify the authenticity of the request and ensure that it has not been tampered with.
     */
    oauthTokenSecret: string
    /**
     * The OAuth2 refresh token used to obtain a new access token when the current one expires.
     * This token is used to refresh the access token without requiring the user to reauthorize the application.
     * It is typically used when the access token has a short lifespan and needs to be renewed periodically.
     */
    oauthRefreshToken: string
    /**
     * The expiration time of the OAuth2 access token, represented as a Unix timestamp in milliseconds.
     * This value indicates when the access token will expire and no longer be valid for making requests to the OAuth2 provider.
     */
    oauthTokenExpiresAt: number | null
    /**
     * The OAuth2 authorization code verifier used in the PKCE (Proof Key for Code Exchange) flow.
     */
    oauthVerifier: string
    version: string
    /**
     * The signature method used for signing requests to the OAuth2 provider.
     */
    signatureMethod: string
  }

  class OAuth2 {
    /**
     * Creates an OAuth2 instance with the given options.
     * @param options The options for the OAuth2 instance.
     * @param options.consumerKey The consumer key for the OAuth2 instance.
     * @param options.consumerSecret The consumer secret for the OAuth2 instance.
     * @param options.authorizeUrl The URL to redirect the user to for authorization.
     * @param options.accessTokenUrl The URL to request the access token from. Optional, if not provided, the access token will be requested from the authorize URL.
     * @param options.responseType The response type to use when requesting the access token. Defaults to "code".
     * @param options.contentType The content type to use when requesting the access token. Defaults to "application/x-www-form-urlencoded".
     * @throws Error if the options are invalid or if the OAuth2 instance cannot be created.
     */
    constructor(options: {
      consumerKey: string
      consumerSecret: string
      authorizeUrl: string
      accessTokenUrl?: string
      responseType: string
      contentType?: string
    })

    /**
     * If your oauth provider need to use basic authentification set value to true, defaults to false.
     */
    accessTokenBasicAuthentification: boolean

    /**
     * Set to true to deactivate state check. Be careful of CSRF.
     */
    allowMissingStateCheck: boolean

    /**
     * Encode callback url, some services require it to be encoded.
     */
    encodeCallbackURL: boolean

    /**
     * Encode callback url inside the query, this is second encoding phase when the entire query string gets assembled. In rare cases, like with Imgur, the url needs to be encoded only once and this value needs to be set to `false`.
     */
    encodeCallbackURLQuery: boolean

    /**
     * This method initiates the OAuth2 authorization flow.
     * It redirects the user to the OAuth2 provider's authorization page, where they can grant access to the application.
     * After the user grants access, they will be redirected back to the specified callback URL with an authorization code.
     * You script can then use this code to request an access token.
     * @param options The options for the authorization request.
     * @param options.callbackURL The URL to redirect the user to after authorization. Optional, if not provided, the default callback URL will be used (defaults to "scripting://oauth_callback/current_script_encoded_name"). You can use `Script.createOAuthCallbackURL(uniqueName)` to create your unique callback URL.
     * @param options.scope The scope of the authorization request. This is a space-separated list of permissions that the application is requesting.
     * @param options.state A unique string that is used to prevent CSRF attacks. This should be a random string that is generated by the application.
     * @param options.parameters Additional parameters to include in the authorization request. This can be used to pass additional information to the OAuth2 provider.
     * @param options.headers Additional headers to include in the authorization request. This can be used to pass additional information to the OAuth2 provider.
     * @param options.codeVerifier The code verifier for PKCE (Proof Key for Code Exchange) flow. This is a random string that is used to verify the authorization code.
     * @param options.codeChallenge The code challenge for PKCE flow. This is a hashed version of the code verifier that is sent to the OAuth2 provider.
     * @param options.codeChallengeMethod The method used to hash the code verifier. This can be "plain" or "S256". If not provided, the default is "S256".
     * @returns A promise that resolves to an `OAuthCredential` object containing the OAuth tokens and other information.
     * @throws Error if the authorization request fails.
     */
    authorize(options: {
      callbackURL?: string
      scope: string
      state: string
      parameters?: Record<string, any>
      headers?: Record<string, string>
    } & ({
      codeVerifier: string
      codeChallenge: string
      codeChallengeMethod: string
    } | {
      codeVerifier?: never
      codeChallenge?: never
      codeChallengeMethod?: never
    })): Promise<OAuthCredential>

    /**
     * This method is used to renew the access token using a refresh token.
     * It sends a request to the OAuth2 provider's token endpoint to exchange the refresh token for a new access token.
     * The new access token can then be used to access protected resources on behalf of the user.
     * @param options The options for the token renewal request.
     * @param options.refreshToken The refresh token to use for renewing the access token.
     * @param options.parameters Additional parameters to include in the token renewal request. This can be used to pass additional information to the OAuth2 provider.
     * @param options.headers Additional headers to include in the token renewal request. This can be used to pass additional information to the OAuth2 provider.
     * @returns A promise that resolves to an `OAuthCredential` object containing the new OAuth tokens and other information.
     * @throws Error if the token renewal request fails.
     */
    renewAccessToken(options: {
      refreshToken: string
      parameters?: Record<string, any>
      headers?: Record<string, string>
    }): Promise<OAuthCredential>
  }

  type EditorControllerOptions = {
    /**
     * The initial content of the editor.
     */
    content?: string
    /**
     * The extension is used to indicate the file type of the content.
     */
    ext?: "tsx" | "ts" | "js" | "jsx" | "txt" | "md" | "css" | "html" | "json"
    /**
     * The read only state of the editor. Defaults to false.
     */
    readOnly?: boolean
  }

  /**
   * A matched text range in the editor, returned by `EditorController.searchText`.
   */
  type EditorTextRange = {
    /**
     * The start offset (character index) of the match in the document.
     */
    start: number
    /**
     * The end offset (character index) of the match in the document.
     */
    end: number
    /**
     * The 1-based line number where the match starts.
     */
    line: number
  }

  /**
   * Options for `EditorController.searchText`.
   */
  type EditorSearchOptions = {
    /**
     * Whether the search is case sensitive. Defaults to false.
     */
    caseSensitive?: boolean
    /**
     * Whether the `query` is treated as a regular expression. Defaults to false.
     */
    regexp?: boolean
    /**
     * Whether to match whole words only. Defaults to false.
     */
    wholeWord?: boolean
  }

  /**
   * This interface allows you to create an editor controller, access and set editor content, listen for content changes, and display an editor or render it through an `Editor` view.
   */
  class EditorController {
    constructor(options?: EditorControllerOptions)
    /**
     * The extension is used to indicate the file type of the content.
     */
    readonly ext: string
    /**
     * The current content of the editor.
     */
    content: string
    /**
     * The content changed callback handler.
     * 
     * It is important to note that when editing in the editor, the onContentChanged callback is not called immediately, but about 100 milliseconds later.
     *
     * This callback reports edits made in the editor. Content you write yourself — assigning `content`
     * or calling `appendContent` — does not trigger it.
     */
    onContentChanged?: (content: string) => void
    /**
     * Call this method to present the editor, returns a promise that fulfilled when the editor is dismissed.
     * You can call this method again when the editor is dismissed and you havn't call the `dispose` method.
     * @param options You can provide this value to override the value of `Script.name`. When the editor code is running, the default value of `Script.name` is `"Temporary Script"`.
     * @param options.navigationTitle The title of the editor navigation bar.
     * @param options.scriptName This value will override the value of `Script.name` when the editor code is running.
     * @param options.fullscreen A boolean value that indicates whether the editor should be presented in fullscreen mode. Defaults to false.
     * @return A promise that resolves when the editor is dismissed.
     */
    present(options?: {
      navigationTitle?: string
      scriptName?: string
      fullscreen?: boolean
    }): Promise<void>
    /**
     * Dismissing the editor. The editor has not been disposed, so you can call the `present` method again to show the editor.
     */
    dismiss(): Promise<void>
    /**
     * Scroll the editor so that the given 1-based line number is centered, and place the cursor there.
     * @param line The 1-based line number.
     */
    scrollToLine(line: number): void
    /**
     * Scroll the editor so that the given character offset is centered, and place the cursor there.
     * @param position The character offset (index) in the document.
     */
    scrollToPosition(position: number): void
    /**
     * Scroll the editor so that the current selection is visible.
     */
    scrollSelectionIntoView(): void
    /**
     * Get the currently selected text. Resolves to an empty string when there is no selection.
     * The returned promise rejects if the editor is not presented (timeout) or has been disposed.
     */
    getSelectedText(): Promise<string>
    /**
     * Select the text range `[start, end)` and scroll it into view. Combine with `searchText` (or your
     * own matching over `content`) and `replaceSelection` to build a custom search & replace UI.
     * @param start The start character offset.
     * @param end The end character offset.
     */
    setSelection(start: number, end: number): void
    /**
     * Replace the current selection with the given text. When there is no selection, the text is inserted at the cursor.
     * @param text The replacement text.
     */
    replaceSelection(text: string): void
    /**
     * Append text at the end of the document, leaving the selection and the scroll position untouched.
     *
     * Prefer this over `content += text`. Reading `content` returns a mirror that the editor refreshes
     * roughly once a second, so appending through `content` right after the user typed something can
     * silently discard those keystrokes; this method never reads the existing content back.
     * @param text The text to append. Appending an empty string does nothing.
     */
    appendContent(text: string): void
    /**
     * Select all the text in the editor.
     */
    selectAll(): void
    /**
     * Search the whole document and return all matched ranges. The matching runs in the editor, so you don't
     * need to compute offsets yourself; use `setSelection` to highlight a match and `replaceSelection` to replace it.
     * The returned promise rejects if the editor is not presented (timeout) or has been disposed.
     * @param query The text or regular expression source to search for.
     * @param options Search options.
     */
    searchText(query: string, options?: EditorSearchOptions): Promise<EditorTextRange[]>
    /**
     * Undo the last change.
     */
    undo(): void
    /**
     * Redo the last undone change.
     */
    redo(): void
    /**
     * Toggle line comments for the selected lines.
     */
    toggleLineComment(): void
    /**
     * Toggle a block comment around the current selection.
     */
    toggleBlockComment(): void
    /**
     * Release resources. When you no longer need this instance, you must call this method to avoid memory leaks.
     */
    dispose(): void
  }

  /**
   * This interface provides tools to interact with the software keyboard. You can check the visibility of the keyboard, hide it, and listen for changes in its visibility.
   */
  namespace Keyboard {
    /**
     * A read-only property that indicates whether the keyboard is currently visible.
     */
    const visible: boolean

    /**
     * Hides the keyboard if it is currently visible.
     */
    function hide(): void

    /**
     * Adds a listener function that is called whenever the keyboard's visibility changes.
     */
    function addVisibilityListener(listener: (visible: boolean) => void): void

    /**
     * Removes a previously added visibility listener.
     */
    function removeVisibilityListener(listener: (visible: boolean) => void): void
  }

  type UnitType = {
    value: number
    symbol: string
    formatted: string
  }

  /**
   * Temperature is a comparative measure of thermal energy. The SI unit for temperature is the kelvin (K), which is defined in terms of the triple point of water. Temperature is also commonly measured by degrees of various scales, including Celsius (°C) and Fahrenheit (°F).
   */
  type UnitTemperature = UnitType

  /**
   * Speed is the magnitude of velocity, or the rate of change of position. Speed can be expressed by SI derived units in terms of meters per second (m/s), and is also commonly expressed in terms of kilometers per hour (km/h) and miles per hour (mph).
   */
  type UnitSpeed = UnitType

  /**
   * Length is the dimensional extent of matter. The SI unit for length is the meter (m), which is defined in terms of the distance traveled by light in a vacuum.
   */
  type UnitLength = UnitType

  /**
   * Angle is a quantity of rotation. The SI unit for angle is the radian (rad), which is dimensionless and defined to be the angle subtended by an arc that is equal in length to the radius of a circle. Angle is also commonly expressed in terms of degrees (°) and revolutions (rev).
   */
  type UnitAngle = UnitType

  /**
   * Pressure is the normal force over a surface. The SI unit for pressure is the pascal (Pa), which is derived as one newton of force over one square meter (1 Pa = 1 N / 1 m2).
   */
  type UnitPressure = UnitType

  /**
   * Contains wind data of speed, direction, and gust.
   */
  type WeatherWind = {
    compassDirection: string
    direction: UnitAngle
  }

  type WeatherCondition =
    /**Blizzard. */
    | "blizzard"

    /** Blowing dust or sandstorm. **/
    | "blowingDust"

    /** Blowing or drifting snow. **/
    | "blowingSnow"

    /** Breezy, light wind. **/
    | "breezy"

    /** Clear. **/
    | "clear"

    /** Cloudy, overcast conditions. **/
    | "cloudy"

    /** Drizzle or light rain. **/
    | "drizzle"

    /** Flurries or light snow. **/
    | "flurries"

    /** Fog. **/
    | "foggy"

    /** Freezing drizzle or light rain. **/
    | "freezingDrizzle"

    /** Freezing rain. **/
    | "freezingRain"

    /** Frigid conditions, low temperatures, or ice crystals. **/
    | "frigid"

    /** Hail. **/
    | "hail"

    /** Haze. **/
    | "haze"

    /** Heavy rain. **/
    | "heavyRain"

    /** Heavy snow. **/
    | "heavySnow"

    /** High temperatures. **/
    | "hot"

    /** Hurricane. **/
    | "hurricane"

    /** Thunderstorms covering less than 1/8 of the forecast area. **/
    | "isolatedThunderstorms"

    /** Mostly clear. **/
    | "mostlyClear"

    /** Mostly cloudy. **/
    | "mostlyCloudy"

    /** Partly cloudy. **/
    | "partlyCloudy"

    /** Rain. **/
    | "rain"

    /** Numerous thunderstorms spread across up to 50% of the forecast area. **/
    | "scatteredThunderstorms"

    /** Sleet. **/
    | "sleet"

    /** Smoky. **/
    | "smoky"

    /** Snow. **/
    | "snow"

    /** Notably strong thunderstorms. **/
    | "strongStorms"

    /** Snow flurries with visible sun. **/
    | "sunFlurries"

    /** Rain with visible sun. **/
    | "sunShowers"

    /** Thunderstorms. **/
    | "thunderstorms"

    /** Tropical storm. **/
    | "tropicalStorm"

    /** Windy. **/
    | "windy"

    /** Wintry mix. **/
    | "wintryMix"

  type WeatherPressureTrend =
    /** The pressure is rising. */
    | "rising"

    /** The pressure is falling. */
    | "falling"

    /** The pressure is not changing. */
    | "steady"

  type WeatherUVIndex = {
    value: number
    category: WeatherExposureCategory
  }

  /**
   *  Risk of harm from unprotected sun exposure.
   */
  type WeatherExposureCategory =
    /// The UV index is low.
    ///
    /// The valid values of this property are 0, 1, and 2.
    | "low"

    /// The UV index is moderate.
    ///
    /// The valid values of this property are 3, 4, and 5.
    | "moderate"

    /// The UV index is high.
    ///
    /// The valid values of this property are 6 and 7.
    | "high"

    /// The UV index is very high.
    ///
    /// The valid values of this property are 8, 9, and 10.
    | "veryHigh"

    /// The UV index is extreme.
    ///
    /// The valid values of this property are 11 and higher.
    | "extreme"

  /**
   * An object that provides additional weather information.
   */
  type WeatherMetadata = {
    /**
     * The time of the weather data request.
     */
    date: number
    /**
     * The time the weather data expires.
     */
    expirationDate: number
    /**
     * The location of the request.
     */
    location: LocationInfo
  }

  /**
   * An object that describes the current conditions observed at a location.
   */
  type CurrentWeather = {
    /**
     * The current temperature.
     */
    temperature: UnitTemperature
    /**
     * The feels-like temperature when factoring wind and humidity.
     */
    apparentTemperature: UnitTemperature
    /**
     * The temperature at which relative humidity is 100%.
     */
    dewPoint: UnitTemperature
    /**
     * The percentage of the sky covered with clouds.
     */
    cloudCover: number
    /**
     * The amount of water vapor in the air.
     */
    humidity: number
    /**
     * The sea level air pressure in millibars.
     */
    pressure: UnitPressure
    /**
     * The direction of change of the sea level air pressure.
     */
    pressureTrend: WeatherPressureTrend
    /**
     * The wind speed, direction, and gust.
     */
    wind: WeatherWind
    /**
     * An enumeration value indicating the condition at the time.
     */
    condition: WeatherCondition
    /**
     * The date timestamp of the current weather.
     */
    date: number
    /**
     * A Boolean value indicating whether there is daylight.
     */
    isDaylight: boolean
    /**
     * The level of ultraviolet radiation.
     */
    uvIndex: WeatherUVIndex
    /**
     * The distance at which terrain is visible.
     */
    visibility: UnitLength
    /**
     * Descriptive information about the current weather data.
     */
    metadata: WeatherMetadata
    /**
     * The SF Symbol icon that represents the current weather condition and whether it’s daylight at the current date.
     */
    symbolName: string
    /**
     * 
     * (iOS 18.0+ only) The percentage of the sky covered with low-altitude, middle altitude and high-altitude clouds during the period.
     */
    cloudCoverByAltitude?: CloudCoverByAltitude
    /**
     * The current precipitation intensity in kilometers per hour.
     */
    precipitationIntensity: UnitSpeed
  }

  type WeatherPrecipitation =
    /// No precipitation.
    | "none"

    /// A form of precipitation consisting of solid ice.
    | "hail"

    /// Wintry Mix.
    | "mixed"

    /// Rain.
    | "rain"

    /// A form of precipitation consisting of ice pellets.
    | "sleet"

    /// Snow.
    | "snow"

  type WeatherMoonPhase =
    /// The disk is unlit where the moon is not visible.
    | "new"

    /// The disk is partially lit as the moon is waxing.
    | "waxingCrescent"

    /// The disk is half lit.
    | "firstQuarter"

    /// The disk is half lit as the moon is waxing.
    | "waxingGibbous"

    /// The disk is fully lit where the moon is visible.
    | "full"

    /// The disk is half lit as the moon is waning.
    | "waningGibbous"

    /// The disk is half lit.
    | "lastQuarter"

    /// The disk is partially lit as the moon is waning.
    | "waningCrescent"


  type WeatherMoonEvents = {
    moonrise?: number
    moonset?: number
    phase: WeatherMoonPhase
  }

  type WeatherSunEvents = {
    astronomicalDawn?: number
    astronomicalDusk?: number
    civilDawn?: number
    civilDusk?: number
    nauticalDawn?: number
    nauticalDusk?: number
    solarMidnight?: number
    solarNoon?: number
    sunrise?: number
    sunset?: number
  }

  type SnowfallAmount = {
    amount: UnitLength
    amountLiquidEquivalent: UnitLength
    maximum: UnitLength
    maximumLiquidEquivalent: UnitLength
    minimum: UnitLength
    minimumLiquidEquivalent: UnitLength
  }

  /**
   * An object that provides a breakdown of amounts of all forms of precipitation that is expected to occur over a period of time.
   */
  type PrecipitationAmountByType = {
    hail: UnitLength
    mixed: UnitLength
    precipitation: UnitLength
    rainfall: UnitLength
    sleet: UnitLength
    snowfallAmount: SnowfallAmount
  }

  /**
   * Contains the percentage of sky covered by low, medium and high altitude cloud.
   */
  type CloudCoverByAltitude = {
    high: number
    medium: number
    low: number
  }

  type DayPartForecast = {
    cloudCover: number
    condition: WeatherCondition
    cloudCoverByAltitude: CloudCoverByAltitude
    highWindSpeed: UnitSpeed
    highTemperature: UnitTemperature
    lowTemperature: UnitTemperature
    maximumHumidity: number
    maximumVisibility: UnitLength
    minimumHumidity: number
    minimumVisibility: UnitLength
    precipitation: WeatherPrecipitation
    precipitationAmountByType: PrecipitationAmountByType
    precipitationChance: number
    wind: WeatherWind
  }

  type DayWeather = {
    /**
     * The daytime high temperature.
     */
    highTemperature: UnitTemperature
    /**
     * The overnight low temperature.
     */
    lowTemperature: UnitTemperature
    /**
     * The description of precipitation for this day.
     */
    precipitation: WeatherPrecipitation
    /**
     * The probability of precipitation during the day.
     */
    precipitationChance: number
    /**
     * The lunar events for the day.
     */
    moon: WeatherMoonEvents
    /**
     * The solar events for the day.
     */
    sun: WeatherSunEvents
    /**
     * The wind speed, direction, and gust.
     */
    wind: WeatherWind
    /**
     * A description of the weather condition on this day.
     */
    condition: WeatherCondition
    /**
     * The start time of the day weather.
     */
    date: number
    /**
     * The expected intensity of ultraviolet radiation from the sun.
     */
    uvIndex: WeatherUVIndex
    /**
     * The SF Symbol icon that represents the day weather condition.
     */
    symbolName: string

    /**
     * (iOS 18.0+only) The weather forecast from 7AM - 7PM on this day.
     */
    daytimeForecast?: DayPartForecast
    /**
     * (iOS 18.0+only) The time at which the high temperature occurs on this day.
     */
    highTemperatureTime?: number
    /**
     * (iOS 18.0+only) The maximum sustained wind speed.
     */
    highWindSpeed?: UnitSpeed
    /**
     * (iOS 18.0+only) The maximum amount of water vapor in the air for the day.
     */
    maximumHumidity?: number
    /**
     * (iOS 18.0+only) The maximum distance at which terrain is visible for the day.
     */
    maximumVisibility?: number
    /**
     * (iOS 18.0+only) The minimum amount of water vapor in the air for the day.
     */
    minimumHumidity?: number
    /**
     * (iOS 18.0+only) The minimum distance at which terrain is visible for the day.
     */
    minimumVisibility?: number
    /**
     * (iOS 18.0+only) The time at which the low temperature occurs on this day.
     */
    lowTemperatureTime?: number
    /**
     * (iOS 18.0+only) A breakdown of amounts of all forms of precipitation forecasted for the day.
     */
    precipitationAmountByType?: PrecipitationAmountByType
    /**
     * (iOS 18.0+only) The weather forecast for 7PM on this day until 7AM the following day.
     */
    overnightForecast?: DayPartForecast
    /**
     * (iOS 18.0+only) The forecast from now until midnight local time.
     */
    restOfDayForecast?: DayPartForecast
  }

  type HourWeather = {
    /**
     * The apparent, or “feels like” temperature during the hour.
     */
    apparentTemperature: UnitTemperature
    /**
     * The humidity for the hour.
     */
    humidity: number
    /**
     * The temperature during the hour.
     */
    temperature: UnitTemperature
    /**
     * The amount of moisture in the air.
     */
    dewPoint: UnitTemperature
    /**
     * The atmospheric pressure at sea level at a given location.
     */
    pressure: UnitPressure
    /**
     * The kind and amount of atmospheric pressure change over time.
     */
    pressureTrend: WeatherPressureTrend
    /**
     * The percentage of the sky covered with clouds.
     */
    cloudCover: number
    /**
     * A description of the weather condition for this hour.
     */
    condition: WeatherCondition
    /**
     * The presence or absence of daylight at the requested location and hour.
     */
    isDaylight: boolean
    /**
     * The distance at which an object can be clearly seen.
     */
    visibility: UnitLength
    /**
     * The expected intensity of ultraviolet radiation from the sun.
     */
    uvIndex: WeatherUVIndex
    /**
     * Wind data describing the wind speed, direction, and gust.
     */
    wind: WeatherWind
    /**
     * The start time of the hour weather.
     */
    date: number
    /**
     * Description of precipitation for this hour.
     */
    precipitation: WeatherPrecipitation
    /**
     * The probability of precipitation during the hour.
     */
    precipitationChance: number
    /**
     * The SF Symbol icon that represents the hour weather condition and whether it’s daylight on the hour.
     */
    symbolName: string
    /**
     * The amount of precipitation for the hour.
     */
    precipitationAmount: UnitLength
    /**
     * (iOS 18.0+only) The percentage of the sky covered with low altitude, middle altitude and high altitude clouds during the period.
     */
    cloudCoverByAltitude?: CloudCoverByAltitude
    /**
     * (iOS 18.0+only) The amount of snowfall for the hour.
     */
    snowfallAmount?: UnitLength
  }

  type WeatherDailyForecast = {
    metadata: WeatherMetadata
    forecast: DayWeather[]
  }

  type WeatherHourlyForecast = {
    metadata: WeatherMetadata
    forecast: HourWeather[]
  }

  /**
   * Provides an interface for obtaining weather data.
   */
  namespace Weather {
    type Location = {
      /**
     * The latitude in degrees.
     */
      latitude: number
      /**
       * The longitude in degrees.
       */
      longitude: number
    }
    /**
     * Query current weather by speficeid location.
     */
    function requestCurrent(location: Location): Promise<CurrentWeather>
    /**
     * Query the daily forecast by specified location. This returns 10 contiguous days, beginning with the current day.
     * @param location The location to query.
     * @param options The options for the query.
     * @param options.startDate The start date for the forecast.
     * @param options.endDate The end date for the forecast.
     * @returns A promise that resolves to the daily forecast.
     */
    function requestDailyForecast(location: Location, options?: {
      startDate: Date
      endDate: Date
    }): Promise<WeatherDailyForecast>
    /**
     * Query the hourly forecast by specified location. This returns 25 contiguous hours, beginning with the current hour.
     * @param location The location to query.
     * @param options The options for the query.
     * @param options.startDate The start date for the forecast.
     * @param options.endDate The end date for the forecast.
     * @returns A promise that resolves to the hourly forecast.
     */
    function requestHourlyForecast(location: Location, options?: {
      startDate: Date
      endDate: Date
    }): Promise<WeatherHourlyForecast>
  }

  type JSONSchemaArray = {
    type: "array"
    items: JSONSchemaType
    required?: boolean
    description: string
  }

  type JSONSchemaObject = {
    type: "object"
    properties: Record<string, JSONSchemaType>
    required?: boolean
    description: string
  }

  type JSONSchemaPrimitive = {
    type: "string" | "number" | "boolean"
    required?: boolean
    description: string
  }

  type JSONSchemaType = JSONSchemaPrimitive | JSONSchemaArray | JSONSchemaObject

  namespace Assistant {

    /**
     * The provider for the Assistant API.
     */
    type Provider = "openai" | "gemini" | "anthropic" | "deepseek" | "openrouter" | "grok" | {
      custom: string
    }


    /** Public model capabilities; request headers and arbitrary provider settings are omitted. */
    type ProviderModelInfo = {
      contextWindow: number
      maxTokens?: number
      temperature?: number
      providerInputTokenLimit?: number
      providerOutputTokenLimit?: number
      supportsImages?: boolean
      supportsAudio?: boolean
      supportsVideo?: boolean
      supportsPDF?: boolean
      supportsPromptCache: boolean
      supportsGenerateImage?: boolean
      supportsImageEdit?: boolean
      imageOnly?: boolean
      thinking?: boolean
      reasoningEffort?: "none" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max"
    }

    /** One configured account. IDs remain stable when the account is renamed. */
    type ProviderInfo = {
      providerID: string
      name: string
      provider: Provider
      modelId: string
      models: Record<string, ProviderModelInfo>
    }

    /**
     * Lists local provider accounts in persistent configuration order.
     * Does not fetch remote models, sign in, or return credentials or request headers.
     * Accounts may require sign-in before requests can use them.
     */
    function getProviders(): Promise<ProviderInfo[]>

    type ModelSelection = {
      provider: Provider
      providerID: string
      modelId: string
    }

    /**
     * Presents configured providers/models in the script's UI context.
     * Returns the selected account/model, or null on cancellation; global defaults are unchanged.
     * providerID selects an exact account; provider, when also supplied, must match.
     */
    function presentModelPicker(options?: {
      provider?: Provider
      providerID?: string
      modelId?: string
    }): Promise<ModelSelection | null>

    /**
     * A chunk of text output from the assistant.
     */
    type StreamTextChunk = {
      type: 'text'
      content: string
    }

    /**
     * An image content output from the assistant.
     */
    type StreamImageContent = {
      type: 'image'
      content: {
        data: string
        mediaType: string
      }
    }

    /**
     * A chunk of reasoning output from the assistant.
     */
    type StreamReasoningChunk = {
      type: 'reasoning'
      content: string
    }

    /**
     * A chunk of usage output from the assistant.
     */
    type StreamUsageChunk = {
      type: 'usage'
      content: {
        /**
         * The total cost of the request.
         */
        totalCost: number | null
        /**
         * The number of tokens that were read from cache.
         */
        cacheReadTokens: number | null
        /**
         * The number of tokens that were written to cache.
         */
        cacheWriteTokens: number | null
        /**
         * The number of input tokens.
         */
        inputTokens: number
        /**
         * The number of output tokens.
         */
        outputTokens: number
      }
    }

    type StreamChunk = StreamTextChunk | StreamReasoningChunk | StreamImageContent | StreamUsageChunk

    /**
     * The text content of a message.
     */
    type MessageTextContent = string | {
      type: 'text'
      content: string
    }

    /**
     * The image content of a message.
     */
    type MessageImageContent = {
      type: 'image'
      /**
       * Base64 encoded image data string. Must include the `data:image/xxx;base64,` prefix.
       */
      content: string
    }

    /**
     * The document content of a message.
     */
    type MessageDocumentContent = {
      type: 'document'
      content: {
        /**
         * The MIME type of the document data.
         */
        mediaType: string
        /**
         * Base64 encoded document data string.
         */
        data: string
      }
    }

    /**
     * The content of a message.
     */
    type MessageContent = MessageTextContent | MessageImageContent | MessageDocumentContent

    type MessageItem = {
      role: "user" | "assistant"
      content: MessageContent | MessageContent[]
    }

    /**
     * Indicates whether the user has access to the assistant.
     */
    const isAvailable: boolean


    /**
     * Indicates whether the assistant chat page is currently presented.
     */
    const isPresented: boolean

    /**
     * Indicates whether there is an active conversation with the assistant.
     */
    const hasActiveConversation: boolean

    /**
     * Requests streamed output from the assistant, returning a ReadableStream of chunks. You can pass in a system prompt, a list of messages, and specify the AI provider and model to use.
     * @param options The options for the request.
     * @param options.systemPrompt The system prompt to use for the request.
     * @param options.messages The messages to use for the request.
     * @param options.provider A legacy provider selector. A built-in type uses its first configured account.
     * @param options.providerID An exact configured account ID, obtainable from getProviders() or the Provider panel. May be supplied without provider; unknown IDs and mismatches reject.
     * @example
     * const stream = await Assistant.requestStreaming({
     *   systemPrompt: "You are a helpful assistant.",
     *   messages: [
     *     {
     *       role: "user",
     *       content: "Tell me a joke."
     *     }
     *   ],
     *   provider: "openai"
     * })
     * for await (const chunk of stream) {
     *   console.log(chunk)
     * }
     */
    function requestStreaming(options: {
      systemPrompt?: string | null
      messages: MessageItem | MessageItem[]
      provider?: Provider
      providerID?: string
      modelId?: string
    }): Promise<ReadableStream<StreamChunk>>
    /**
     * Requests structured JSON output from the assistant.
     * @param prompt The input prompt for the assistant.
     * @param schema The expected output JSON schema.
     * @param options The options for the request.
     * @param options.provider A legacy provider selector. A built-in type uses its first configured account.
     * @param options.providerID An exact configured account ID, obtainable from getProviders() or the Provider panel. May be supplied without provider; unknown IDs and mismatches reject.
     * @param options.modelId You must ensure the specified ID matches a model supported by that provider (e.g., `"gpt-4-turbo"` for OpenAI, or `"gemini-2.5-pro"` for Gemini). If not specified, the app will use the default model configured for the provider.
     * @returns A promise that resolves to the structured data.
     */
    function requestStructuredData<R>(
      prompt: string,
      schema: JSONSchemaArray | JSONSchemaObject,
      options?: {
        provider?: Provider
        providerID?: string
        modelId?: string
      }
    ): Promise<R>
    /**
     * Requests structured JSON output from the assistant.
     * @param prompt The input prompt for the assistant.
     * @param images The input images for the assistant, array of image data URIs, format: `data:image/png;base64,{base64}`. Do not pass too many images, or the request will fail.
     * @param schema The expected output JSON schema.
     * @param options The options for the request.
     * @param options.provider A legacy provider selector. A built-in type uses its first configured account.
     * @param options.providerID An exact configured account ID, obtainable from getProviders() or the Provider panel. May be supplied without provider; unknown IDs and mismatches reject.
     * @param options.modelId You must ensure the specified ID matches a model supported by that provider (e.g., `"gpt-4-turbo"` for OpenAI, or `"gemini-1.5-pro"` for Gemini). If not specified, the app will use the default model configured for the provider.
     * @returns A promise that resolves to the structured data.
     */
    function requestStructuredData<R>(
      prompt: string,
      images: string[],
      schema: JSONSchemaArray | JSONSchemaObject,
      options?: {
        provider?: Provider
        providerID?: string
        modelId?: string
      }
    ): Promise<R>

    /**
     * Starts a conversation with the assistant. You can pass in a message and an optional list of images to send to the assistant. You should call `present` to present the assistant chat page.
     * If the conversation is already running, this method will throw an error. You should call `stopConversation` to stop the conversation before starting a new one.
     * @param options The options for the conversation.
     * @param options.message The message to send to the assistant.
     * @param options.images The images to send to the assistant.
     * @param options.autoStart Whether to start the conversation automatically. Defaults to false.
     * @param options.systemPrompt The system prompt to use for the conversation. The default system prompt is the Scripting Assistant system prompt, the Assistant Tools are available in this prompt. If you want to use a different system prompt, you can pass it in here, and the Assistant Tools are not available anymore.
     * @param options.modelId The model ID to use for the conversation.
     * @param options.provider A legacy provider selector; a built-in type uses its first configured account.
     * @param options.providerID The exact configured account ID. User can change the account in the assistant chat page.
     * @returns A promise that resolves when the conversation is created, or throws an error if the operation fails.
     */
    function startConversation(options: {
      message: string
      images?: UIImage[]
      autoStart?: boolean
      systemPrompt?: string
      modelId?: string
      provider?: Provider
      providerID?: string
    }): Promise<void>

    /**
     * Stops the conversation with the assistant. This will dismiss the assistant chat page.
     * @returns A promise that resolves when the conversation is stopped, or throws an error if the operation fails.
     */
    function stopConversation(): Promise<void>

    /**
     * Presents the assistant chat page. You can call this method after `startConversation` to present the assistant chat page, or represent the conversation after `dismiss` is called.
     * @returns A promise that resolves when the assistant chat page is dismissed, or throws an error if the operation fails.
     */
    function present(): Promise<void>

    /**
     * Dismisses the assistant chat page. If `stopConversation` is called, this method will be called automatically.
     * @returns A promise that resolves when the assistant chat page is dismissed, or throws an error if the operation fails.
     */
    function dismiss(): Promise<void>
  }

  /**
   * Represents a file operation within the script editor.
   */
  type ScriptEditorFileOperation = {
    /**
     * The line number at which the operation should begin.
     */
    startLine: number
    /**
     * The content involved in the operation (e.g. text to insert or replace).
     */
    content: string
  }

  /**
   * Represents a replace instruction within the script editor.
   */
  type ScriptEditorReplaceInstruction = {
    existingBlock: string
    newBlock: string
    contextBefore?: string
    contextAfter?: string
    startLineHint?: number
  }

  /**
   * Represents a lint error in a script.
   */
  type ScriptLintError = {
    /**
     * The line number where the error occurred.
     */
    line: number
    /**
     * The column number where the error occurred.
     */
    column: number
    /**
     * The range start of characters where the error occurred.
     */
    from: number
    /**
     * The range end of characters where the error occurred.
     */
    to: number
    /**
     * A message describing the linting issue.
     */
    message: string
  }

  /**
   * Interface for interacting with the script editor.
   */
  interface ScriptEditorProvider {
    /**
     * The name of the current script project.
     */
    readonly scriptName: string
    /**
     * Checks if a file exists at the given relative path.
     * @param relativePath - The relative path to the file.
     * @returns True if the file exists, otherwise false.
     */
    exists(relativePath: string): boolean
    /**
     * Returns all folder paths within the current script project.
     */
    getAllFolders(): string[]
    /**
     * Returns all file paths within the current script project.
     */
    getAllFiles(): string[]
    /**
     * Retrieves the content of the specified file.
     * @param relativePath - The relative path to the file.
     * @returns A promise that resolves with the file content, or null if not found.
     */
    getFileContent(relativePath: string): Promise<string | null>
    /**
     * Updates the content of the specified file.
     * @param relativePath - The relative path to the file.
     * @param content - The new content for the file.
     * @returns A promise that resolves with a boolean indicating success.
     */
    updateFileContent(relativePath: string, content: string): Promise<boolean>
    /**
     * Writes content to the specified file. If the file does not exist, it will be created automatically.
     * @param relativePath - The relative path to the file.
     * @param content - The content to write.
     * @returns A promise that resolves with a boolean indicating success.
     */
    writeToFile(relativePath: string, content: string): Promise<boolean>
    /**
     * Inserts content into the specified file based on the provided operations.
     * @param relativePath - The relative path to the file.
     * @param operations - An array of operations describing where and what content to insert.
     * @returns A promise that resolves with a boolean indicating success.
     */
    insertContent(relativePath: string, operations: ScriptEditorFileOperation[]): Promise<boolean>
    /**
     * Replaces content in the specified file based on the provided operations.
     * @param relativePath - The relative path to the file.
     * @param instructions - An array of instructions describing where and what content to replace.
     * @returns A promise that resolves with a boolean indicating success.
     */
    replaceInFile(relativePath: string, instructions: ScriptEditorReplaceInstruction[]): Promise<boolean>
    /**
     * Opens a diff editor for the specified file, comparing its current content with the provided content.
     * @param relativePath - The relative path to the file.
     * @param content - The content to compare against.
     */
    openDiffEditor(relativePath: string, content: string): void
    /**
     * Retrieves the current lint errors from the script editor.
     * @returns An object mapping file paths to arrays of lint errors.
     */
    getLintErrors(): Record<string, ScriptLintError[]>
  }

  /**
   * Function that generates an approval request prompt for the user.
   */
  type AssistantToolApprovalRequestFn<P> = (
    /**
     * The tool's input parameters.
     */
    params: P,
    /**
     * When the tool is exclusively available for the script editor, a ScriptEditorProvider instance is provided
     * to allow communication with the editor.
     */
    scriptEditorProvider?: ScriptEditorProvider
  ) => Promise<{
    /**
     * Optional title for the approval dialog (defaults to the tool's `displayName` if not provided).
     */
    title?: string
    /**
     * The message displayed to the user when requesting approval.
     */
    message: string
    /**
     * Optional preview button that allows the user to view the tool's expected output prior to approval.
     */
    previewButton?: {
      /**
       * The label for the preview button.
       */
      label: string
      /**
       * The function executed when the preview button is clicked.
       */
      action: () => void
    }
    /**
     * The label for the primary approval button. If omitted, this button will not be displayed.
     */
    primaryButtonLabel?: string
    /**
     * The label for the secondary approval button. If omitted, this button will not be displayed.
     */
    secondaryButtonLabel?: string
  }>

  /**
   * Test function for generating an approval request prompt.
   */
  type AssistantToolApprovalRequestTestFn<P> = (params: P) => void

  /**
   * Represents the user's action in response to an approval request.
   */
  type UserActionForApprovalRequest = {
    /**
     * Indicates whether the primary button was clicked.
     * If no primary button is provided, this value should always be false.
     */
    primaryConfirmed: boolean
    /**
     * Indicates whether the secondary button was clicked.
     * If no secondary button is provided, this value should always be false.
     */
    secondaryConfirmed: boolean
  }

  type AssistantToolOutputTextPart = {
    type: "text"
    text: string
  }

  type AssistantToolOutputImagePart = {
    type: "image"
    base64: string
    mimeType?: string
  }

  type AssistantToolOutputPart = string | AssistantToolOutputTextPart | AssistantToolOutputImagePart

  type AssistantToolDeprecatedExecutionResult = {
    /**
     * Indicates whether the tool execution was successful.
     */
    success: boolean
    /**
     * The response message to be returned to the assistant.
     */
    message: string
  }

  type AssistantToolResponseResult = {
    /**
     * Indicates whether the tool execution was successful.
     */
    success: boolean
    /**
     * Structured output parts returned by the tool.
     */
    output: {
      /**
       * The parts of the response to be displayed to the user.
       */
      userParts?: AssistantToolOutputPart[]
      /**
       * The parts of the response to be sent to the assistant.
       */
      assistantParts?: AssistantToolOutputPart[]
    }
  }

  type AssistantToolExecutionResult = AssistantToolDeprecatedExecutionResult | AssistantToolResponseResult

  /**
   * Function to execute the tool after receiving user approval.
   */
  type AssistantToolExecuteWithApprovalFn<P> = (
    /**
     * The tool's input parameters.
     */
    params: P,
    /**
     * The user's action (i.e., which approval button was clicked).
     */
    userAction: UserActionForApprovalRequest,
    /**
     * When the tool is exclusively available for the script editor, a ScriptEditorProvider instance is provided
     * to allow communication with the editor.
     */
    scriptEditorProvider?: ScriptEditorProvider
  ) => Promise<AssistantToolExecutionResult>

  /**
   * Test function for executing the tool with approval.
   */
  type AssistantToolExecuteWithApprovalTestFn<P> = (
    /**
     * The tool's input parameters.
     */
    params: P,
    /**
     * The user's action (i.e., which approval button was clicked).
     */
    userAction: UserActionForApprovalRequest
  ) => void

  /**
   * Function to execute the tool.
   */
  type AssistantToolExecuteFn<P> = (
    /**
     * The tool's input parameters.
     */
    params: P,
    /**
     * When the tool is exclusively available for the script editor, a ScriptEditorProvider instance is provided
     * to allow communication with the editor.
     */
    scriptEditorProvider?: ScriptEditorProvider
  ) => Promise<AssistantToolExecutionResult>

  /**
   * Test function for executing the tool.
   */
  type AssistantToolExecuteTestFn<P> = (params: P) => void

  namespace AssistantTool {

    type OnCancel = () => string | null | undefined

    type UIRenderResponse = (result: AssistantToolResponseResult) => void

    type UIProps<P> = {
      params: P
      response: UIRenderResponse
      /**
       * Indicates whether the current tool call is auto-approved.
       */
      isAutoApprove: boolean
      scriptEditorProvider?: ScriptEditorProvider
    }

    type UIRenderTestOptions = {
      /**
       * Simulate tool call auto-approval behavior in test mode.
       */
      isAutoApprove?: boolean
      /**
       * Initial storage state used during test.
       */
      initialState?: Record<string, any>
      /**
       * Whether to capture screenshot in test mode.
       */
      screenshot?: boolean
    }

    type UIRenderTestFn<P> = (params: P, options?: UIRenderTestOptions) => void

    /**
     * Registers the function that renders the interactive UI for the tool.
     * @param view - The function component that renders the UI.
     * @returns A test function for the UI rendering.
     */
    function registerUIView<P>(view: FunctionComponent<UIProps<P>>): UIRenderTestFn<P>

    /**
     * The function to be called when the tool is cancelled by the user.
     * Returns a message to the assistant. 
     * 
     * This function will be set to `null` after it is called, you should set this function in your tool execution function.
     */
    var onCancel: OnCancel | null | undefined

    /**
     * Indicates whether the tool has been cancelled by the user.
     */
    const isCancelled: boolean

    /**
     * Registers the function that generates an approval request prompt for the user.
     * @param requestFn - The function that creates the approval request.
     * @returns A test function for the approval request.
     */
    function registerApprovalRequest<P>(
      requestFn: AssistantToolApprovalRequestFn<P>
    ): AssistantToolApprovalRequestTestFn<P>
    /**
     * Registers the function that executes the tool after user approval.
     * @param executeFn - The function that executes the tool with approval.
     * @returns A test function for the execution with approval.
     */
    function registerExecuteToolWithApproval<P>(
      executeFn: AssistantToolExecuteWithApprovalFn<P>
    ): AssistantToolExecuteWithApprovalTestFn<P>
    /**
     * Registers the function that executes the tool.
     * @param executeFn - The function that executes the tool.
     * @returns A test function for the execution.
     */
    function registerExecuteTool<P>(
      executeFn: AssistantToolExecuteFn<P>
    ): AssistantToolExecuteTestFn<P>
    /**
     * Reports a message when the tool is executing.
     * @param message - The message to report.
     * @param id - The id of the report message, you can replace the message with the same id. It is useful when you want to update the message.
     */
    function report(message: string, id?: string): void
    /**
     * Gets a stored state value by key.
     */
    function getState<T = any>(key: string): T | null
    /**
     * Stores a state value by key.
     */
    function setState(key: string, value: any): void
    /**
     * Removes a stored state value by key.
     */
    function removeState(key: string): void
    /**
     * Clears all stored state values for this tool call.
     */
    function clearState(): void
  }

  /**
   * This interface allows you present a mail compose view.
   * @deprecated
   * Use MailUI instead.
   */
  namespace Mail {
    const isAvailable: boolean

    /**
     * Presents a mail compose view with the specified options.
     * @param options Presents a mail compose view with the specified options.
     * @param options.toRecipients An array specifying the email addresses of recipients.
     * @param options.ccRecipients An array specifying the email addresses of recipients to include in the CC (carbon copy) list.
     * @param options.bccRecipients An array specifying the email addresses of recipients to include in the BCC (blind carbon copy) list.
     * @param options.preferredSendingEmailAddress A string specifying the preferred email address used to send this message.
     * @param options.subject A string containing the subject of the email message.
     * @param options.body A string containing the body contents of the email message.
     * @param options.attachments Adds the specified attachments to the email message.
     * @param options.attachments.data The data to attach to the email.
     * @param options.attachments.mimeType The MIME type of the attachment. See [MIME types](http://www.iana.org/assignments/media-types/media-types.xhtml) for more information.
     * @param options.attachments.fileName The filename of the attachment.
     * @returns A promise that resolves with the result of the mail compose view, which can be "cancelled", "sent", "failed", or "saved".
     * @throws If the Mail API is not available or if the options are invalid.
     */
    function present(options: {
      toRecipients: string[]
      ccRecipients?: string[]
      bccRecipients?: string[]
      preferredSendingEmailAddress?: string
      subject?: string
      body?: string
      attachments?: {
        data: Data
        mimeType: string
        fileName: string
      }[]
    }): Promise<"cancelled" | "sent" | "failed" | "saved">
  }

  /**
   * This interface allows you present a mail compose view.
   */
  namespace MailUI {
    const isAvailable: boolean

    /**
     * Presents a mail compose view with the specified options.
     * @param options Presents a mail compose view with the specified options.
     * @param options.toRecipients An array specifying the email addresses of recipients.
     * @param options.ccRecipients An array specifying the email addresses of recipients to include in the CC (carbon copy) list.
     * @param options.bccRecipients An array specifying the email addresses of recipients to include in the BCC (blind carbon copy) list.
     * @param options.preferredSendingEmailAddress A string specifying the preferred email address used to send this message.
     * @param options.subject A string containing the subject of the email message.
     * @param options.body A string containing the body contents of the email message.
     * @param options.attachments Adds the specified attachments to the email message.
     * @param options.attachments.data The data to attach to the email.
     * @param options.attachments.mimeType The MIME type of the attachment. See [MIME types](http://www.iana.org/assignments/media-types/media-types.xhtml) for more information.
     * @param options.attachments.fileName The filename of the attachment.
     * @returns A promise that resolves with the result of the mail compose view, which can be "cancelled", "sent", "failed", or "saved".
     * @throws If the Mail API is not available or if the options are invalid.
     */
    function present(options: {
      toRecipients: string[]
      ccRecipients?: string[]
      bccRecipients?: string[]
      preferredSendingEmailAddress?: string
      subject?: string
      body?: string
      attachments?: {
        data: Data
        mimeType: string
        fileName: string
      }[]
    }): Promise<"cancelled" | "sent" | "failed" | "saved">
  }

  /**
   * This interface allows you to present a message compose view.
   */
  namespace MessageUI {
    /**
     * Returns true if the user has set up the device for sending text only messages.
     */
    const isAvailable: boolean
    /**
     * Returns true if the user has set up the device for including subjects in messages.
     */
    const canSendSubject: boolean
    /**
     * Returns true if the user has set up the device for including attachments in messages
     */
    const canSendAttachments: boolean

    /**
     * Presents a message compose view with the specified options.
     * @param options Presents a message compose view with the specified options.
     * @param options.recipients An array specifying the phone numbers of recipients.
     * @param options.body A string containing the body contents of the message.
     * @param options.subject A string containing the subject of the message. If `MessageUI.canSendSubject` is false, this option will be ignored.
     * @param options.attachments Adds the specified attachments to the message. If `MessageUI.canSendAttachments` is false, this option will be ignored.
     * @param options.attachments.data The data to attach to the message.
     * @param options.attachments.mimeType The MIME type of the attachment. See [MIME types](http://www.iana.org/assignments/media-types/media-types.xhtml) for more information.
     * @param options.attachments.fileName The filename of the attachment.
     * @returns A promise that resolves with the result of the message compose view, which can be "cancelled", "sent", or "failed".
     * @throws If the MessageUI API is not available or if the options are invalid.
     */
    function present(options: {
      recipients: string[]
      body: string
      subject?: string
      attachments?: {
        data: Data
        type: UTType
        fileName: string
      }[]
    }): Promise<"cancelled" | "sent" | "failed">
  }

  /**
   * Represents the birthday details of a contact.
   */
  interface ContactBirthday {
    /** The year of the birthday. */
    year?: number
    /** The month of the birthday. */
    month?: number
    /** The day of the birthday. */
    day?: number
  }

  /**
   * Represents a labeled value for contact properties such as phone, email, or URL.
   */
  interface ContactLabeledValue {
    /** The label for the value (e.g., "home", "work"). */
    label: string
    /** The value associated with the label (e.g., a phone number or email address). */
    value: string
  }

  /**
   * Represents a labeled date for contact properties such as anniversaries or other dates.
   */
  interface ContactLabeledDate {
    /**
     * The label for the date (e.g., "anniversary", "birthday").
     */
    label: string
    /**
     * The date value.
     */
    value: {
      year: number
      month: number
      day: number
    }
  }

  /**
   * Represents the postal address details of a contact.
   */
  interface ContactPostalAddress {
    /** The label for the postal address. */
    label: string
    /** The street information of the address. */
    street: string
    /** The city of the address. */
    city: string
    /** The state or province of the address. */
    state: string
    /** The postal code of the address. */
    postalCode: string
    /** The country of the address. */
    country: string
    /** The ISO country code of the address. */
    isoCountryCode: string
  }

  /**
   * Represents the social profile information of a contact.
   */
  interface ContactSocialProfile {
    /** The label for the social profile (e.g., "Facebook", "Twitter"). */
    label: string
    /** The service type for the social profile. */
    service: string
    /** The username for the social profile. */
    username: string
    /** The unique identifier of the social profile. */
    userIdentifier: string
    /** The URL associated with the social profile. */
    urlString: string
  }

  /**
   * Represents the instant messaging information of a contact.
   */
  interface ContactInstantMessageAddress {
    /** The label for the instant messaging address. */
    label: string
    /** The username used in instant messaging. */
    username: string
    /** The service type for instant messaging (e.g., "Skype"). */
    service: string
  }

  /**
   * Represents all available information for a contact.
   */
  interface ContactInfo {
    /** The unique identifier of the contact. */
    identifier: string
    /** The given (first) name of the contact. */
    givenName: string
    /** The family (last) name of the contact. */
    familyName: string
    /** The middle name of the contact (optional). */
    middleName?: string
    /** The name prefix (e.g., "Mr.", "Ms.") of the contact (optional). */
    namePrefix?: string
    /** The name suffix (e.g., "Jr.", "Sr.") of the contact (optional). */
    nameSuffix?: string
    /** The nickname of the contact (optional). */
    nickname?: string
    /** The image data of the contact. It is recommended that you fetch this property only when you need to access its value, such as when you need to display the contact’s profile picture. */
    imageData?: Data
    /** The phonetic given name of the contact (optional). */
    phoneticGivenName?: string
    /** The phonetic middle name of the contact (optional). */
    phoneticMiddleName?: string
    /** The phonetic family name of the contact (optional). */
    phoneticFamilyName?: string
    /** The organization name associated with the contact (optional). */
    organizationName?: string
    /** The department name within the organization (optional). */
    departmentName?: string
    /** The job title of the contact (optional). */
    jobTitle?: string
    /** The birthday details of the contact (optional). */
    birthday?: ContactBirthday
    /** An array of labeled dates associated with the contact (e.g., anniversaries, other dates). */
    dates: ContactLabeledDate[]
    // /** Additional notes about the contact (optional). */
    // note?: string
    /** An array of labeled phone numbers. */
    phoneNumbers: ContactLabeledValue[]
    /** An array of labeled email addresses. */
    emailAddresses: ContactLabeledValue[]
    /** An array of postal addresses. */
    postalAddresses: ContactPostalAddress[]
    /** An array of labeled URL addresses. */
    urlAddresses: ContactLabeledValue[]
    /** An array of social profile details. */
    socialProfiles: ContactSocialProfile[]
    /** An array of instant messaging addresses. */
    instantMessageAddresses: ContactInstantMessageAddress[]
  }

  /**
   * Represents the type of contact container.
   */
  enum ContactContainerType {
    unassigned,
    local,
    exchange,
    cardDAV,
  }

  /**
   * Represents a contact container.
   */
  interface ContactContainer {
    identifier: string
    name: string
    type: ContactContainerType
  }

  /**
   * Represents a contact group.
   */
  interface ContactGroup {
    identifier: string
    name: string
  }

  /**
   * Provides an interface for interacting with the contacts database.
   */
  namespace Contact {
    /**
     * Creates a new contact.
     * @param info - An object containing the contact details. Must include at least a givenName or familyName.
     * @param containerIdentifier - (Optional) The identifier of the container to which the contact should be added.
     * @returns A promise will resolve the created contact as a ContactInfo object, or throw an error if creation fails.
     */
    function createContact(
      info: {
        /** The given (first) name of the contact. */
        givenName: string
        /** The family (last) name of the contact. */
        familyName: string
        /** The middle name of the contact (optional). */
        middleName?: string
        /** The name prefix (e.g., "Mr.", "Ms.") of the contact (optional). */
        namePrefix?: string
        /** The name suffix (e.g., "Jr.", "Sr.") of the contact (optional). */
        nameSuffix?: string
        /** The nickname of the contact (optional). */
        nickname?: string
        /** The image data of the contact. */
        imageData?: Data
        /** The phonetic given name of the contact (optional). */
        phoneticGivenName?: string
        /** The phonetic middle name of the contact (optional). */
        phoneticMiddleName?: string
        /** The phonetic family name of the contact (optional). */
        phoneticFamilyName?: string
        /** The organization name associated with the contact (optional). */
        organizationName?: string
        /** The department name within the organization (optional). */
        departmentName?: string
        /** The job title of the contact (optional). */
        jobTitle?: string
        /** The birthday details of the contact (optional). */
        birthday?: ContactBirthday
        /** An array of labeled dates associated with the contact (e.g., anniversaries, other dates). */
        dates?: ContactLabeledDate[]
        // /** Additional notes about the contact (optional). */
        // note?: string
        /** An array of labeled phone numbers (optional). */
        phoneNumbers?: ContactLabeledValue[]
        /** An array of labeled email addresses (optional). */
        emailAddresses?: ContactLabeledValue[]
        /** An array of postal addresses (optional). */
        postalAddresses?: ContactPostalAddress[]
        /** An array of labeled URL addresses (optional). */
        urlAddresses?: ContactLabeledValue[]
        /** An array of social profile details (optional). */
        socialProfiles?: ContactSocialProfile[]
        /** An array of instant messaging addresses (optional). */
        instantMessageAddresses?: ContactInstantMessageAddress[]
      },
      containerIdentifier?: string
    ): Promise<ContactInfo>

    /**
     * Updates an existing contact.
     * @param info - An object containing updated contact details. Must include the contact's unique identifier.
     * @returns Return a promise will resolve the updated ContactInfo object if the update is successful, otherwise throw an error.
     */
    function updateContact(info: {
      /** The unique identifier of the contact. */
      identifier: string
      givenName?: string
      familyName?: string
      middleName?: string
      namePrefix?: string
      nameSuffix?: string
      nickname?: string
      imageData?: Data
      phoneticGivenName?: string
      phoneticMiddleName?: string
      phoneticFamilyName?: string
      organizationName?: string
      departmentName?: string
      jobTitle?: string
      birthday?: ContactBirthday
      dates?: ContactLabeledDate[]
      phoneNumbers?: ContactLabeledValue[]
      emailAddresses?: ContactLabeledValue[]
      postalAddresses?: ContactPostalAddress[]
      urlAddresses?: ContactLabeledValue[]
      socialProfiles?: ContactSocialProfile[]
      instantMessageAddresses?: ContactInstantMessageAddress[]
    }): Promise<ContactInfo>

    /**
     * Fetches a contact by its identifier.
     * @param identifier - The unique identifier of the contact.
     * @param options - (Optional) An object containing fetch options.
     * @returns A promiss will resolve a ContactInfo object representing the contact, or throw an error.
     */
    function fetchContact(identifier: string, options?: {
      /**
       * It is recommended that you fetch this property only when you need to access its value, such as when you need to display the contact’s profile picture.
       */
      fetchImageData?: boolean
    }): Promise<ContactInfo>

    /**
     * Fetches all contacts.
     * @param options - (Optional) An object containing fetch options.
     * @returns An array of ContactInfo objects.
     */
    function fetchAllContacts(options?: {
      /**
       * It is recommended that you fetch this property only when you need to access its value, such as when you need to display the contact’s profile picture.
       */
      fetchImageData?: boolean
    }): Promise<ContactInfo[]>

    /**
     * Fetches all contacts in a specified container.
     * @param containerIdentifier - The unique identifier of the container.
     * @param options - (Optional) An object containing fetch options.
     * @returns An array of ContactInfo objects.
     */
    function fetchContactsInContainer(containerIdentifier: string, options?: {
      /**
       * It is recommended that you fetch this property only when you need to access its value, such as when you need to display the contact’s profile picture.
       */
      fetchImageData?: boolean
    }): Promise<ContactInfo[]>

    /**
     * Fetches all contacts in a specified group.
     * @param groupIdentifier - The unique identifier of the group.
     * @param options - (Optional) An object containing fetch options.
     * @returns An array of ContactInfo objects.
     */
    function fetchContactsInGroup(groupIdentifier: string, options?: {
      /**
       * It is recommended that you fetch this property only when you need to access its value, such as when you need to display the contact’s profile picture.
       */
      fetchImageData?: boolean
    }): Promise<ContactInfo[]>

    /**
     * Deletes a contact by its identifier.
     * @param identifier - The unique identifier of the contact.
     * @returns A promise resolve nothing if deletion is successful, or throw an error.
     */
    function deleteContact(identifier: string): Promise<void>

    /**
     * Fetches all contact containers.
     * @returns A promise will resolve an array of container objects containing properties such as identifier, name, and type.
     */
    function fetchContainers(): Promise<ContactContainer[]>

    /**
     * Fetches groups.
     * @param containerIdentifiers - (Optional) An array of container identifiers to limit the search.
     * @returns A promise will resolve an array of group objects containing properties like identifier, name.
     */
    function fetchGroups(containerIdentifiers?: string[]): Promise<ContactGroup[]>

    /**
     * Creates a new group.
     * @param info - An object containing the group details. Must include both name and containerIdentifier.
     * @param containerIdentifier - (Optional) The identifier of the container to which the group should be added.
     * @returns A promise will resolve the created group as a ContactGroup object, or throw an error if creation fails.
     */
    function createGroup(groupName: string, containerIdentifier?: string): Promise<ContactGroup>

    /**
     * Deletes a group by its identifier.
     * @param identifier - The unique identifier of the group.
     * @returns A promise will resolve nothing if deletion is successful, or throw an error.
     */
    function deleteGroup(identifier: string): Promise<void>

    /**
     * Adds a contact to a specified group.
     * @param contactIdentifier - The unique identifier of the contact.
     * @param toGroup - The unique identifier of the group.
     * @returns A promise will resolve nothing if the contact is added successfully, or throw an error.
     */
    function addContactToGroup(contactIdentifier: string, toGroup: string): Promise<void>

    /**
     * Removes a contact from a specified group.
     * @param contactIdentifier - The unique identifier of the contact.
     * @param fromGroup - The unique identifier of the group.
     * @returns A promise will resolve nothing if the contact is removed successfully, or throw an error.
     */
    function removeContactFromGroup(contactIdentifier: string, fromGroup: string): Promise<void>

    /**
     * The default container identifier, typically the identifier of the first container in the contacts database.
     */
    const defaultContainerIdentifier: Promise<string>
  }

  /**
   * A block of recognized text.
   */
  type RecognizedText = {
    /**
     * The recognized text.
     */
    content: string
    /**
     * The confidence level is a normalized value between 0.0 and 1.0, where 1.0 represents the highest confidence.
     */
    confidence: number
    /**
     * The bounding box of the recognized text.
     */
    boundingBox: {
      x: number
      y: number
      width: number
      height: number
    }
  }

  /**
   * Options for text recognition.
   */
  type RecognizeTextOptions = {
    /**
     * A value that determines whether the request prioritizes accuracy or speed in text recognition.
     * The default value is "accurate".
     * - "accurate": Prioritizes accuracy over speed.
     * - "fast": Prioritizes speed over accuracy.
     */
    recognitionLevel?: "accurate" | "fast"
    /**
     * An array of languages to detect, in priority order.
     * 
     * The order of the languages in the array defines the order in which languages are used during language processing and text recognition.
     * 
     * Specify the languages as ISO language codes.
     */
    recognitionLanguages?: string[]
    /**
     * A Boolean value that indicates whether the request applies language correction during the recognition process.
     */
    usesLanguageCorrection?: boolean
    /**
     * The minimum height, relative to the image height, of the text to recognize.
     * 
     * Specify a floating-point number relative to the image height. For example, to limit recognition to text that’s half of the image height, use 0.5. Increasing the size reduces memory consumption and expedites recognition with the tradeoff of ignoring text smaller than the minimum height. The default value is 1/32, or 0.03125.
     */
    minimumTextHeight?: number
    /**
     * An array of strings to supplement the recognized languages at the word-recognition stage.
     * 
     * Custom words take precedence over the standard lexicon. The request ignores this value if `usesLanguageCorrection` is false.
     */
    customWords?: string[]
  }

  /**
   * This module provides an interface for text recognition tasks.
   * It allows you to detect and recognize text in images or camera input.
   */
  namespace Vision {

    /**
     * Recognizes text in the provided image.
     * @param image The image to be processed for text recognition.
     * @param options An optional object containing various options for text recognition.
     * @returns A promise that resolves with the recognized text and its bounding box.
     */
    function recognizeText(
      image: UIImage,
      options?: RecognizeTextOptions
    ): Promise<{
      /**
       * The recognized text.
       */
      text: string
      /**
       * This is an array of recognized text blocks, each containing the recognized text, confidence level, and bounding box.
       */
      candidates: RecognizedText[]
    }>

    /**
     * Recognizes text in the camera input.
     * @param options An optional object containing various options for text recognition.
     * @returns A promise that resolves with an array of recognized texts. If the user cancels the operation, the promise rejects with an error.
     */
    function scanDocument(options?: RecognizeTextOptions): Promise<string[]>
  }

  /**
   * On-device text analysis APIs that wrap Apple's NaturalLanguage framework:
   * language identification, tokenization, part-of-speech / named-entity /
   * sentiment tagging, word & sentence embeddings, gazetteer lookups, and
   * contextual embeddings.
   *
   * All synchronous functions on this namespace return their result directly —
   * the work is local, free, and typically completes in milliseconds.
   */
  namespace NaturalLanguage {
    /**
   * ISO BCP-47 language code (e.g. `"en"`, `"zh-Hans"`, `"ja"`). Strings are passed
   * through to Apple's `Language(rawValue:)`, so any value Apple recognizes is
   * accepted — the union below is just for editor hints.
   */
    type Language =
      | "en" | "zh-Hans" | "zh-Hant" | "ja" | "ko"
      | "es" | "fr" | "de" | "it" | "pt" | "ru" | "nl" | "sv" | "no" | "da" | "fi"
      | "pl" | "tr" | "cs" | "sk" | "hu" | "ro" | "el" | "bg" | "uk" | "hr"
      | "ar" | "he" | "fa" | "ur" | "hi" | "bn" | "ta" | "te" | "kn" | "ml"
      | "mr" | "gu" | "pa" | "or"
      | "th" | "vi" | "id" | "ms" | "lo" | "km" | "my"
      | "am" | "ka" | "hy" | "mn" | "kk" | "ckb" | "si" | "is" | "ca"
      | "und"
      | (string & {})

    type TokenUnit = "word" | "sentence" | "paragraph" | "document"

    /**
     * Half-open UTF-16 range, mirroring `NSRange`. Indices line up with native
     * JS string indexing (`text.substring(location, location + length)`).
     */
    type StringRange = {
      location: number
      length: number
    }

    type TokenAttributes = {
      /** The token contains emoji codepoints. */
      emoji?: boolean
      /** The token is a numeric sequence. */
      numeric?: boolean
      /** The token consists of symbol characters. */
      symbolic?: boolean
    }

    type TokenRange = {
      range: StringRange
      text: string
      attributes: TokenAttributes
    }

    type LanguageHypothesis = {
      language: Language
      confidence: number
    }

    /**
     * Detect the dominant language of `text`. Returns a BCP-47 language code or
     * `null` if the recognizer can't make a guess (e.g. text too short).
     */
    function dominantLanguage(text: string): Language | null

    /**
     * Return the top-K language hypotheses for `text`, sorted by confidence
     * (descending). Pass `constraints` to restrict the candidate set and
     * `hints` to bias the recognizer with prior probabilities.
     *
     * @example
     * ```ts
     * const hypotheses = NaturalLanguage.languageHypotheses("Buenos días", {
     *   maximumCount: 2,
     *   constraints: ["es", "pt"],
     * })
     * ```
     */
    function languageHypotheses(
      text: string,
      options?: {
        /** How many candidates to return. Defaults to 3. */
        maximumCount?: number
        /** Restrict the recognizer to this set of languages. */
        constraints?: Language[]
        /** Prior probabilities, keyed by BCP-47 code. */
        hints?: { [language: string]: number }
      }
    ): LanguageHypothesis[]

    /**
     * Split `text` into tokens at the requested granularity.
     *
     * @param options.unit Token granularity. Defaults to `"word"`.
     * @param options.language Optional hint to help the tokenizer choose a model.
     *
     * @example
     * ```ts
     * const sentences = NaturalLanguage.tokenize(article, { unit: "sentence" })
     * sentences.forEach(t => console.log(t.text))
     * ```
     */
    function tokenize(
      text: string,
      options?: {
        unit?: TokenUnit
        language?: Language
      }
    ): TokenRange[]

    /**
     * Linguistic tag scheme. Custom NLModel-defined schemes are not exposed yet.
     */
    type TagScheme =
      | "tokenType"
      | "lexicalClass"
      | "nameType"
      | "nameTypeOrLexicalClass"
      | "lemma"
      | "language"
      | "script"
      | "sentimentScore"

    /**
     * Enumeration filters applied while walking tags. Mirrors `Tagger.Options`.
     */
    type TaggerOptions = {
      omitWords?: boolean
      omitPunctuation?: boolean
      omitWhitespace?: boolean
      omitOther?: boolean
      /** Treat sequences of personal-name tokens (e.g. "John Smith") as a single tag. */
      joinNames?: boolean
      /** Treat contractions (e.g. "don't") as a single tag. */
      joinContractions?: boolean
    }

    type TagResult = {
      /** Apple's `NLTag` rawValue (e.g. `"Noun"`, `"PersonalName"`). `null` when no tag at this position. */
      tag: string | null
      range: StringRange
    }

    type NamedEntityKind = "personalName" | "placeName" | "organizationName"

    type NamedEntityResult = {
      entity: NamedEntityKind
      text: string
      range: StringRange
    }

    type TagHypothesesResult = {
      /** Candidate tag rawValue → confidence (0...1). */
      hypotheses: { [tag: string]: number }
      range: StringRange
    }

    /**
     * Linguistic tagger. Construct with the schemes you want to use, attach a
     * text via `setText`, then query single positions or whole ranges.
     *
     * Convenience methods `enumerateNamedEntities` and `sentimentScore` cover
     * the two most common workflows without manually wiring tag scheme flags.
     *
     * @example
     * ```ts
     * const tagger = new NaturalLanguage.Tagger(["nameType", "lexicalClass"])
     * tagger.setText("Tim Cook visited Beijing yesterday.")
     * const entities = tagger.enumerateNamedEntities()
     * // [{ entity: "personalName", text: "Tim Cook", range: ... },
     * //  { entity: "placeName",    text: "Beijing",  range: ... }]
     * ```
     */
    class Tagger {
      /**
       * Schemes supported for this unit and language on the current device.
       * Availability does not guarantee detailed tags or accurate predictions.
       *
       */
      static availableTagSchemes(unit: TokenUnit, language: Language): TagScheme[]

      constructor(tagSchemes: TagScheme[])

      /** Attach the text to analyze. All subsequent queries operate on this string. */
      setText(text: string): void

      /**
       * Override the language hint for the whole text or a sub-range.
       * Omit `range` to apply to the entire text.
       * Explicit invalid ranges throw TypeError or RangeError without changing the hint.
       */
      setLanguage(language: Language, range?: StringRange): void

      /**
       * Attach one or more gazetteers to a tag scheme. Tokens that hit a
       * gazetteer entry will be tagged with the corresponding label, taking
       * precedence over the system model for that scheme.
       *
       * The scheme must be one of the schemes passed to the constructor.
       */
      setGazetteers(gazetteers: Gazetteer[], scheme: TagScheme): void

      /**
       * Look up the tag covering a single UTF-16 offset.
       * Returns `null` if `at` is out of range; the inner `tag` may still be `null`
       * when no tag of the requested scheme exists at that position.
       * Positions must be numbers and finite safe integers (TypeError / RangeError).
       * `at === text.length` and any position in empty text return null.
       */
      tag(at: number, unit: TokenUnit, scheme: TagScheme): TagResult | null

      /**
       * Enumerate all tags in a range. Pass `null` to scan the whole text.
       * Explicit ranges require nonnegative safe integer location/length within
       * the text's UTF-16 bounds; invalid input throws TypeError or RangeError.
       * Valid zero-length ranges return an empty array.
       */
      tags(
        range: StringRange | null,
        unit: TokenUnit,
        scheme: TagScheme,
        options?: TaggerOptions
      ): TagResult[]

      /**
       * Up to maximumCount candidate tags at a position. Key order is unspecified.
       * at must be a finite safe integer; maximumCount must be a positive safe integer.
       * Invalid numeric inputs throw TypeError or RangeError. Out-of-text integer
       * positions return empty hypotheses with a zero range.
       */
      tagHypotheses(
        at: number,
        unit: TokenUnit,
        scheme: TagScheme,
        maximumCount: number
      ): TagHypothesesResult

      /**
       * Convenience over `tags(..., "word", "nameType", ...)`: returns
       * person / place / organization mentions only, with `joinNames` enabled
       * so multi-token names appear as a single entity.
       * Explicit ranges follow the same validation rules as tags().
       */
      enumerateNamedEntities(
        range?: StringRange,
        options?: TaggerOptions
      ): NamedEntityResult[]

      /**
       * Sentiment score in the range `[-1.0, 1.0]` (negative → positive),
       * scored at paragraph granularity starting from `range.location`.
       * Returns `null` when no sentiment can be computed.
       * The range length does not limit scoring to a substring or aggregate paragraphs.
       * A valid zero-length range queries its start paragraph; at text end returns null.
       * Invalid explicit ranges throw TypeError or RangeError.
       * Scores are model predictions, not confidence, and may misclassify text.
       *
       * Requires the tagger to have been constructed with `"sentimentScore"`
       * in its scheme list.
       */
      sentimentScore(range?: StringRange): number | null
    }

    /**
     * Distance metric used by Embedding lookups. Apple currently exposes
     * only cosine distance, but the parameter is reserved for future metrics.
     */
    type DistanceType = "cosine"

    type EmbeddingNeighbor = {
      token: string
      /** Cosine distance ∈ [0, 2]; smaller is closer. */
      distance: number
    }

    /**
     * On-device word and sentence embeddings. Get an instance from
     * `wordEmbedding(language)` or `sentenceEmbedding(language)` — direct
     * construction is not supported.
     *
     * The static factories return `null` when no embedding is available for
     * the requested language on this OS revision.
     *
     * @example
     * ```ts
     * const emb = NaturalLanguage.Embedding.wordEmbedding("en")
     * if (emb) {
     *   console.log(emb.distance("cat", "kitten"))     // small
     *   console.log(emb.neighbors("happy", 5))         // ~5 nearest words
     * }
     * ```
     */
    class Embedding {
      private constructor()

      /** Word-level embedding (iOS 12+). */
      static wordEmbedding(language: Language, revision?: number): Embedding | null
      /** Sentence-level embedding (iOS 14+). Returns `null` on iOS 13. */
      static sentenceEmbedding(language: Language, revision?: number): Embedding | null

      readonly language: Language | null
      readonly dimension: number
      readonly vocabularySize: number
      readonly revision: number

      /** Whether `token` is present in this embedding's vocabulary. */
      contains(token: string): boolean

      /** Vector for `token`, or `null` if the token is not in vocabulary. */
      vector(token: string): number[] | null

      /**
       * Cosine distance between two tokens. Returns `null` if either token is
       * outside the embedding's vocabulary — use `contains` to disambiguate
       * "no signal" from "very far apart".
       */
      distance(first: string, second: string, type?: DistanceType): number | null

      /**
       * Up to `maximumCount` nearest neighbors of `token`, sorted by ascending
       * distance. Returns an empty array if `token` is not in vocabulary.
       */
      neighbors(token: string, maximumCount: number, type?: DistanceType): EmbeddingNeighbor[]
    }

    /**
     * A user-supplied lexicon mapping labels to lists of terms. Attach to a
     * `Tagger` via `setGazetteers` to override the system model for a tag
     * scheme — useful for product names, code identifiers, or any custom
     * vocabulary you want NER / lexical tagging to recognize.
     *
     * @example
     * ```ts
     * const gz = new NaturalLanguage.Gazetteer({
     *   product: ["Scripting", "Pro"],
     *   company: ["Acme", "Acme Corp"]
     * }, "en")
     *
     * const tagger = new NaturalLanguage.Tagger(["nameType"])
     * tagger.setGazetteers([gz], "nameType")
     * tagger.setText("Acme Corp ships the Scripting app.")
     * const tags = tagger.tags(null, "word", "nameType", { omitWhitespace: true })
     * // tags include { tag: "product", ... } and { tag: "company", ... }
     * ```
     */
    class Gazetteer {
      /**
       * Build a gazetteer from a `{ label: [term, term, ...] }` dictionary.
       * Throws if the dictionary is malformed (e.g. empty terms, duplicate
       * entries across labels).
       *
       * @param language Optional BCP-47 language hint; pass when the terms
       *                 are language-specific.
       */
      constructor(dictionary: { [label: string]: string[] }, language?: Language)

      /** Language the gazetteer was built for, or `null` if unspecified. */
      readonly language: Language | null

      /** Returns the gazetteer label matching `term`, or `null` for a miss. */
      label(term: string): string | null
    }

    /**
     * BCP-47 script tag (ISO 15924), e.g. `"Latn"`, `"Hans"`, `"Cyrl"`.
     */
    type Script = "Latn" | "Hans" | "Hant" | "Cyrl" | "Hira" | "Arab" | "Hebr" | "Grek" | (string & {})

    type ContextualEmbeddingToken = {
      text: string
      range: StringRange
      /** Dense vector of length `dimension`. */
      vector: number[]
    }

    type ContextualEmbeddingResult = {
      sequenceLength: number
      tokens: ContextualEmbeddingToken[]
    }

    /**
     * Pretrained transformer-style contextual embeddings (iOS 17+). The
     * underlying assets are downloaded on demand — call `prepare()` once
     * before the first `embeddingResult()`.
     *
     * On iOS 16 and earlier, the class is still present but every method
     * rejects with `"ContextualEmbedding requires iOS 17 or later."`.
     *
     * @example
     * ```ts
     * const emb = NaturalLanguage.ContextualEmbedding.forLanguage("en")
     * if (emb) {
     *   await emb.prepare()
     *   const r = await emb.embeddingResult("Hello world", "en")
     *   console.log(r.sequenceLength, r.tokens[0].vector.length)
     * }
     * ```
     */
    class ContextualEmbedding {
      private constructor()

      /** Most recent embedding suitable for the given language, or `null`. */
      static forLanguage(language: Language): ContextualEmbedding | null
      /** Most recent embedding suitable for the given script, or `null`. */
      static forScript(script: Script): ContextualEmbedding | null
      /** Locate an embedding by its model identifier (e.g. for inference matching a training run). */
      static forModelIdentifier(modelIdentifier: string): ContextualEmbedding | null

      readonly modelIdentifier: string
      readonly languages: Language[]
      readonly scripts: Script[]
      readonly revision: number
      readonly dimension: number
      readonly maximumSequenceLength: number
      readonly hasAvailableAssets: boolean

      /**
       * Request that the embedding's assets be loaded onto the device, then
       * resolve. Calling `embeddingResult()` before this resolves will
       * generally fail.
       */
      prepare(): Promise<void>

      /**
       * Compute contextual embedding vectors for `text`. Tokens correspond to
       * the embedding model's own tokenization (typically wordpieces), each
       * with a `vector` of length `dimension`.
       */
      embeddingResult(text: string, language?: Language): Promise<ContextualEmbeddingResult>
    }
  }

  /**
   * This class provides an interface for working with PDF page.
   */
  class PDFPage {
    private constructor()
    /**
     * Creates a PDF page from the given image.
     * @param image The image to be converted to a PDF page.
     */
    static fromImage(image: UIImage): PDFPage | null

    /**
     * The PDF document that contains this page.
     */
    readonly document: PDFDocument | null
    /**
     * The label of the page.
     */
    readonly label: string | null
    /**
     * The number of characters in the page.
     */
    readonly numberOfCharacters: number
    /**
     * The string representation of the page.
     * This is the text content of the page.
     * It may be null if the page is not text-based, for example, if it is an image.
     */
    get string(): Promise<string | null>
    /**
     * The data representation of the page.
     */
    get data(): Promise<Data | null>
  }

  /**
   * This class provides an interface for working with PDF documents.
   * It allows you to read, modify, and save PDF documents.
   */
  class PDFDocument {
    private constructor()
    /**
     * Creates a PDF document from the given data.
     * @param data The data to be converted to a PDF document.
     * @return A PDFDocument instance, or `null` if the data is not a valid PDF document.
     */
    static fromData(data: Data): PDFDocument | null
    /**
     * Creates a PDF document from the given file path.
     * @param filePath The file path to the PDF document.
     * @return A PDFDocument instance, or `null` if the file path is not valid or the document cannot be opened.
     */
    static fromFilePath(filePath: string): PDFDocument | null

    /**
     * The page count of the PDF document.
     */
    readonly pageCount: number
    /**
     * The data representation of the PDF document.
     */
    get data(): Promise<Data | null>
    /**
     * The file path of the PDF document.
     */
    readonly filePath: string | null
    /**
     * The string representation of the PDF document.
     */
    get string(): Promise<string | null>
    /**
     * The lock status of the PDF document.
     */
    readonly isLocked: boolean
    /**
     * The encryption status of the PDF document.
     * This indicates whether the document is encrypted or not.
     */
    readonly isEncrypted: boolean

    /**
     * The attributes of the PDF document.
     * This includes metadata such as author, creation date, and title.
     * The attributes are optional and may be null if not set.
     * You can use this to retrieve or set the document's metadata.
     * @example
     * ```ts
     * const pdfDocument = PDFDocument.fromFilePath("path/to/document.pdf")
     * const attributes = pdfDocument.documentAttributes
     * console.log(attributes.author) // Output: "John Doe"
     * console.log(attributes.creationDate.toLocalString()) // Output: "2023-10-01T12:00:00Z"
     * console.log(attributes.title) // Output: "My PDF Document"
     * ```
     */
    documentAttributes?: {
      author?: string | null
      creationDate?: Date | null
      creator?: string | null
      keywords?: any | null
      modificationDate?: Date | null
      producer?: string | null
      subject?: string | null
      title?: string | null
    } | null

    /**
     * Retrieves the page at the specified index.
     * @param index The index of the page to retrieve.
     * @return The PDFPage instance at the specified index, or null if the index is out of bounds.
     * @example
     * ```ts
     * const pdfDocument = PDFDocument.fromFilePath("path/to/document.pdf")
     * const page = pdfDocument.pageAt(0)
     * if (page) {
     *   console.log(page.string) // Output: "This is the content of the first page."
     * } else {
     *   console.log("Page not found.")
     * }
     * ```
     */
    pageAt(index: number): PDFPage | null
    /**
     * Get the index of the specified page in the document.
     * @param page The PDFPage instance to be searched for in the document.
     * @return The index of the page in the document, or -1 if the page is not found.
     * @example
     * ```ts
     * const pdfDocument = PDFDocument.fromFilePath("path/to/document.pdf")
     * const page = pdfDocument.pageAt(0)
     * const index = pdfDocument.indexOf(page)
     * console.log(`Page index: ${index}`) // Output: "Page index: 0"
     * ```
     */
    indexOf(page: PDFPage): number
    /**
     * Removes the page at the specified index from the document.
     * @param index The index of the page to remove.
     * @example
     * ```ts
     * const pdfDocument = PDFDocument.fromFilePath("path/to/document.pdf")
     * pdfDocument.removePageAt(0) // Removes the first page
     * ```
     */
    removePageAt(index: number): void
    /**
     * Inserts a new page at the specified index in the document.
     * @param page The PDFPage instance to be inserted.
     * @param atIndex The index at which to insert the page.
     * @example
     * ```ts
     * const pdfDocument = PDFDocument.fromFilePath("path/to/document.pdf")
     * const newPage = PDFPage.fromImage(image)
     * pdfDocument.insertPageAt(newPage, 1) // Inserts the new page at index 1
     * ```
     */
    insertPageAt(page: PDFPage, atIndex: number): void
    /**
     * Exchanges the pages at the specified indices in the document.
     * @param atIndex The index of the first page to exchange.
     * @param withPageIndex The index of the second page to exchange.
     * @example
     * ```ts
     * const pdfDocument = PDFDocument.fromFilePath("path/to/document.pdf")
     * pdfDocument.exchangePage(0, 1) // Exchanges the first and second pages
     * ```
     */
    exchangePage(atIndex: number, withPageIndex: number): void
    /**
     * Writes the PDF document to the specified file path.
     * @param toFilePath - The file path where the PDF document will be saved.
     * @param options - (Optional) An object containing encryption options.
     * @param options.ownerPassword - The password for the owner of the document.
     * @param options.userPassword - The password for the user of the document.
     * @param options.burnInAnnotations - A boolean indicating whether to burn in annotations.
     * @param options.saveTextFromOCR - A boolean indicating whether to save text from OCR.
     * @param options.saveImagesAsJPEG - A boolean indicating whether to save images as JPEG.
     * @returns A boolean indicating whether the write operation was successful.
     * @example
     * ```ts
     * const pdfDocument = PDFDocument.fromFilePath("path/to/document.pdf")
     * 
     * // Save the PDF document with encryption.
     * const success = pdfDocument.writeSync("path/to/newDocument.pdf", {
     *   ownerPassword: "ownerPassword",
     *   userPassword: "userPassword"
     * })
     * if (success) {
     *   console.log("PDF document saved successfully.")
     * } else {
     *   console.log("Failed to save PDF document.")
     * }
     * ```
     */
    writeSync(toFilePath: string, options?: {
      ownerPassword?: string
      userPassword?: string
      burnInAnnotations?: boolean
      saveTextFromOCR?: boolean
      saveImagesAsJPEG?: boolean
    }): boolean
    /**
     * Writes the PDF document to the specified file path asynchronously.
     */
    write(toFilePath: string, options?: {
      ownerPassword?: string
      userPassword?: string
      burnInAnnotations?: boolean
      saveTextFromOCR?: boolean
      saveImagesAsJPEG?: boolean
    }): Promise<boolean>
    /**
     * Encrypts the PDF document with the specified password.
     * @see {@link https://developer.apple.com/documentation/pdfkit/pdfdocument/unlock(withpassword:)}
     * @param password The password to unlock the document.
     * @returns A boolean indicating whether the encryption was successful.
     */
    unlock(password: string): boolean
  }

  enum DateFormatterStyle {
    none = 0,
    short = 1,
    medium = 2,
    long = 3,
    full = 4,
  }

  enum DateFormatterBehavior {
    default = 0,
    behavior10_4 = 1040,
  }

  type CalendarIdentifier = "current" | "autoupdatingCurrent" | "gregorian" | "buddhist" | "chinese" | "hebrew" | "islamic" | "japanese" | "persian" | "republicOfChina" | "indian" | "coptic" | "ethiopianAmeteMihret" | "ethiopianAmeteAlem" | "islamicCivil" | "islamicTabular" | "islamicUmmAlQura" | "iso8601" | "persianCivil"

  type TimeZoneIdentifier = "current" | "autoupdatingCurrent" | "gmt" | string

  class DateFormatter {
    constructor()

    static localizedString(date: Date, options: {
      dateStyle: DateFormatterStyle
      timeStyle: DateFormatterStyle
    }): string

    static dateFormat(template: string, locale?: string): string | null

    string(date: Date): string
    date(string: string): Date | null
    setLocalizedDateFormatFromTemplate(template: string): void

    calendar: CalendarIdentifier
    timeZone: TimeZoneIdentifier
    locale: string
    dateFormat: string
    dateStyle: DateFormatterStyle
    timeStyle: DateFormatterStyle
    generatesCalendarDates: boolean
    formatterBehavior: DateFormatterBehavior
    isLenient: boolean
    twoDigitStartDate: Date | null
    defaultDate: Date | null
    eraSymbols: string[]
    monthSymbols: string[]
    shortMonthSymbols: string[]
    weekdaySymbols: string[]
    shortWeekdaySymbols: string[]
    longEraSymbols: string[]
    veryShortMonthSymbols: string[]
    standaloneMonthSymbols: string[]
    shortStandaloneMonthSymbols: string[]
    veryShortStandaloneMonthSymbols: string[]
    quarterSymbols: string[]
    shortQuarterSymbols: string[]
    standaloneQuarterSymbols: string[]
    shortStandaloneQuarterSymbols: string[]
    veryShortWeekdaySymbols: string[]
    standaloneWeekdaySymbols: string[]
    shortStandaloneWeekdaySymbols: string[]
    veryShortStandaloneWeekdaySymbols: string[]
    amSymbol: string
    pmSymbol: string
    gregorianStartDate: Date | null
    doesRelativeDateFormatting: boolean
  }

  /**
   * This class provides an interface for working with date components.
   * It allows you to create and manipulate date components such as year, month, day, hour, minute, second, and nanosecond.
   * You can also check if the date components represent a valid date in the current calendar.
   * The date components can be used to create a Date object, which represents a specific point in time.
   */
  class DateComponents {
    constructor(options?: {
      calendar?: CalendarIdentifier | null
      timeZone?: TimeZoneIdentifier | null
      era?: number | null
      year?: number | null
      yearForWeekOfYear?: number | null
      quarter?: number | null
      month?: number | null
      weekOfMonth?: number | null
      weekOfYear?: number | null
      weekday?: number | null
      weekdayOrdinal?: number | null
      day?: number | null
      hour?: number | null
      minute?: number | null
      second?: number | null
      nanosecond?: number | null
    })
    /**
     * The date calculated from the current components using the current calendar.
     */
    readonly date?: Date | null
    /**
     * Indicates whether the current combination of properties represents a date which exists in the current calendar.
     */
    readonly isValidDate: boolean
    /**
     * The calendar used to interpret the date components.
     * Note: API which uses DateComponents may have different behavior if this value is nil. For example, assuming the current calendar or ignoring certain values.
     */
    calendar?: "current" | "autoupdatingCurrent" | "gregorian" | "buddhist" | "chinese" | "hebrew" | "islamic" | "japanese" | "persian" | "republicOfChina" | "indian" | "coptic" | "ethiopianAmeteMihret" | "ethiopianAmeteAlem" | "islamicCivil" | "islamicTabular" | "islamicUmmAlQura" | "iso8601" | "persianCivil" | null
    /**
     * The time zone used to interpret the date components.
     * An example identifier is "America/Los_Angeles".
     * 
     * Note: This value is interpreted in the context of the calendar in which it is used.
     */
    timeZone?: "current" | "autoupdatingCurrent" | "gmt" | string | null
    /**
     * An era or count of eras.
     */
    era?: number | null
    /**
     * A year or count of years.
     */
    year?: number | null
    /**
     * The year corresponding to a week-counting week.
     */
    yearForWeekOfYear?: number | null
    /**
     * A quarter or count of quarters.
     */
    quarter?: number | null
    /**
     * A month or count of months.
     */
    month?: number | null
    /**
     * Set to true if these components represent a leap month.
     */
    isLeapMonth?: boolean
    /**
     * A week of the month or a count of weeks of the month.
     */
    weekOfMonth?: number | null
    /**
     * A week of the year or a count of weeks of the year.
     */
    weekOfYear?: number | null
    /**
     * A weekday or count of weekdays. Sunday is 1, Monday is 2, and so on.
     */
    weekday?: number | null
    /**
     * A weekday ordinal or count of weekdays in a month.
     * This is the ordinal position of the weekday in the month, where 1 is the first occurrence of the weekday in the month.
     * For example, if the first Monday of the month is the 2nd day,
     * then `weekdayOrdinal` would be 1 for that Monday.
     * If the second Monday of the month is the 9th day,
     * then `weekdayOrdinal` would be 2 for that Monday.
     * If the month has no occurrence of the specified weekday, this value will be null.
     * @example
     * ```ts
     * const components = new DateComponents()
     * components.weekday = 2 // Tuesday
     * components.weekdayOrdinal = 1 // First occurrence of Tuesday in the month
     * ```
     */
    weekdayOrdinal?: number | null
    /**
     * A day of the month or a count of days of the month.
     */
    day?: number | null
    /**
     * An hour or count of hours.
     */
    hour?: number | null
    /**
     * A minute or count of minutes.
     */
    minute?: number | null
    /**
     * A second or count of seconds.
     */
    second?: number | null
    /**
     * A nanosecond or count of nanoseconds.
     */
    nanosecond?: number | null
    /**
     * The day of the year, which is the ordinal date in the year.
     */
    dayOfYear?: number | null

    /**
     * Creates a DateComponents object from the given date.
     * This method extracts the date components such as year, month, day, hour, minute, second, and nanosecond from the provided date.
     * @param date  The date to create the date components from.
     * @returns A DateComponents object representing the date components of the given date.
     */
    static fromDate(date: Date): DateComponents

    /**
     * Creates a DateComponents instance representing the hourly trigger for scheduling purposes. Sets: `minute`.
     * @param date  The date to create the date components from.
     * @returns A DateComponents object representing the hourly trigger.
     */
    static forHourly(date: Date): DateComponents

    /**
     * Creates a DateComponents instance representing the daily trigger. Sets: `hour`, `minute`.
     * @param date The date to create the date components from.
     * @returns A DateComponents object representing the daily date components of the given date.
     */
    static forDaily(date: Date): DateComponents

    /**
     * Creates a DateComponents instance for weekly triggers, useful for weekly recurring events. Sets: `weekday`, `hour`, `minute`.
     * @param date The date to create the date components from.
     * @returns A DateComponents object representing the weekly date components of the given date.
     */
    static forWeekly(date: Date): DateComponents

    /**
     * Creates a DateComponents instance representing a monthly trigger. Sets: `day`, `hour`, `minute`.
     *  @param date The date to create the date components from.
     *  @returns A DateComponents object representing the monthly date components of the given date.
     */
    static forMonthly(date: Date): DateComponents
  }

  /**
   * This class provides an interface for calendar notification triggers.
   * It allows you to create triggers that fire at specific dates and times, with options for repeating the notification.
   */
  class CalendarNotificationTrigger {
    constructor(options: {
      dateMatching: DateComponents
      repeats: boolean
    })
    /**
     * The date components that the trigger matches.
     * This includes properties such as year, month, day, hour, minute, second, and nanosecond.
     * The trigger fires when the current date matches these components.
     * If you want the trigger to fire at a specific time, you can set the hour, minute, second, and nanosecond properties.
     * If you want the trigger to fire at a specific date, you can set the year, month, and day properties.
     * If you want the trigger to fire at a specific time and date, you can set all of these properties.
     * If you want the trigger to fire at the current date and time, you can leave all of these properties unset.
     */
    readonly dateComponents: DateComponents
    /**
     * A boolean value that indicates whether the notification should repeat at the specified date.
     */
    readonly repeats: boolean
    /**
     * Calculates the next trigger date based on the current date and the specified date components.
     * @returns The next trigger date as a Date object, or null if the date components are not set or invalid.
     * If the date components are set to the current date and time, the next trigger date will be the current date and time.
     * If the date components are set to a future date, the next trigger date will be that future date.
     * If the date components are set to a past date, the next trigger date will be null.
     * @example
     * ```ts
     * const dateComponents = new DateComponents()
     * dateComponents.year = 2023
     * dateComponents.month = 10
     * dateComponents.day = 1
     * const trigger = new CalendarNotificationTrigger({
     *   dateMatching: dateComponents,
     *   repeats: false
     * })
     * const nextDate = trigger.nextTriggerDate()
     * console.log(nextDate) // Output: The next trigger date as a Date object, or null if the date components are not set or invalid.
     * ```
     */
    nextTriggerDate(): Date | null
  }

  /**
   * This type defines a circular region with a center point and a radius.
   */
  type LocationCircularRegion = {
    /**
     * A unique identifier for the region.
     */
    identifier: string
    /**
     * The center of the region that defines the location where the notification will be triggered.
     */
    center: {
      /**
       * The latitude of the location that triggers the notification.
       */
      latitude: number
      /**
       * The longitude of the location that triggers the notification.
       */
      longitude: number
    }
    /**
     * The radius in meters that defines the area around the location that triggers the notification.
     * The notification will be triggered when the user enters this area.
     */
    radius: number
    /**
     * A boolean value that indicates whether the region is a circular region.
     * If set to true, the region is a circular region defined by the center and radius.
     * If set to false, the region is a polygonal region defined by the coordinates of the polygon.
     * The default value is true.
     */
    notifyOnEntry: boolean
    /**
     * A boolean value that indicates whether the notification should be triggered when the user exits the specified location.
     * If set to true, the notification will be triggered when the user exits the specified location.
     * If set to false, the notification will not be triggered when the user exits the specified location.
     * The default value is true.
     */
    notifyOnExit: boolean
  }

  /**
   * This class provides an interface for location-based notification triggers.
   */
  class LocationNotificationTrigger {
    /**
     * Creates a location notification trigger.
     * @param options - An object containing the region and repeat options.
     * @param options.region - The region that defines the location where the notification will be triggered.
     * @param options.repeats - A boolean value that indicates whether the notification should repeat when the user enters the specified location.
     * If set to true, the notification will be triggered every time the user enters the specified location.
     * If set to false, the notification will be triggered only once when the user enters the specified location.
     * The default value is false.
     * @example
     * ```ts
     * const region = {
     *   identifier: "myRegion",
     *   center: {
     *     latitude: 37.7749,
     *     longitude: -122.4194
     *   },
     *   radius: 100, // 100 meters
     *   notifyOnEntry: true,
     *   notifyOnExit: false
     * }
     * const trigger = new LocationNotificationTrigger({
     *   region: region,
     *   repeats: false
     */
    constructor(options: {
      region: LocationCircularRegion
      repeats: boolean
    })
    /**
     * The region that defines the location where the notification will be triggered.
     */
    readonly region: LocationCircularRegion
    /**
     * A boolean value that indicates whether the notification should repeat when the user enters the specified location.
     */
    readonly repeats: boolean
  }

  /**
   * This class provides an interface for time interval-based notification triggers.
   * It allows you to create triggers that fire after a specified time interval, with options for repeating the notification.
   * The time interval is specified in seconds, and you can choose whether the notification should repeat at that interval.
   * The trigger can be used to schedule notifications that fire after a certain duration, such as reminders or alerts.
   */
  class TimeIntervalNotificationTrigger {
    /**
     * Creates a time interval notification trigger.
     * @param options - An object containing the time interval and repeat options.
     * @param options.timeInterval - The time interval in seconds after which the notification will be triggered.
     * This is the duration after which the notification will be delivered.
     * For example, if you set this to 3600, the notification will be triggered
     * one hour after the trigger is set.
     * @param options.repeats - A boolean value that indicates whether the notification should repeat at the specified time interval.
     * If set to true, the notification will be triggered repeatedly at the specified time interval.
     * If set to false, the notification will be triggered only once after the specified time interval.
     * The default value is false.
     * @example
     * ```ts
     * const trigger = new TimeIntervalNotificationTrigger({
     *   timeInterval: 3600, // 1 hour
     *   repeats: false // Do not repeat
     * })
     * ```
     */
    constructor(options: {
      timeInterval: number
      repeats: boolean
    })
    /**
     * The time interval in seconds after which the notification will be triggered.
     * This is the duration after which the notification will be delivered.
     * For example, if you set this to 3600, the notification will be triggered
     * one hour after the trigger is set.
     */
    readonly timeInterval: number
    /**
     * A boolean value that indicates whether the notification should repeat at the specified time interval.
     * If set to true, the notification will be triggered repeatedly at the specified time interval.
     * If set to false, the notification will be triggered only once after the specified time interval.
     * The default value is false.
     */
    readonly repeats: boolean
    /**
     * Calculates the next trigger date based on the current time and the specified time interval.
     * @returns The next trigger date as a Date object, or null if the time interval is not set or invalid.
     * If the time interval is set to 0, the next trigger date will be the current date and time.
     * If the time interval is negative, the next trigger date will be null.
     * If the time interval is positive, the next trigger date will be the current date and time plus the specified time interval.
     * @example
     * ```ts
     * const trigger = new TimeIntervalNotificationTrigger()
     * trigger.timeInterval = 3600 // 1 hour
     * const nextDate = trigger.nextTriggerDate()
     * console.log(nextDate) // Output: The current date and time plus 1 hour
     * ```
     */
    nextTriggerDate(): Date | null
  }

  /**
   * This type defines the identifiers for various health-related quantity types.
   * These identifiers are used to specify the type of health data being accessed or recorded.
   * Each identifier corresponds to a specific health metric, such as body mass index, heart rate, step count, and more.
   * @see {@link https://developer.apple.com/documentation/healthkit/hkquantitytypeidentifier}
   */
  type HealthQuantityType =
    "appleSleepingWristTemperature" |
    "bodyFatPercentage" |
    "bodyMass" |
    "bodyMassIndex" |
    "electrodermalActivity" |
    "height" |
    "leanBodyMass" |
    "waistCircumference" |
    "activeEnergyBurned" |
    "appleExerciseTime" |
    "appleMoveTime" |
    "appleStandTime" |
    "basalEnergyBurned" |
    "crossCountrySkiingSpeed" |
    "cyclingCadence" |
    "cyclingFunctionalThresholdPower" |
    "cyclingPower" |
    "cyclingSpeed" |
    "distanceCrossCountrySkiing" |
    "distanceCycling" |
    "distanceDownhillSnowSports" |
    "distancePaddleSports" |
    "distanceRowing" |
    "distanceSkatingSports" |
    "distanceSwimming" |
    "distanceWalkingRunning" |
    "distanceWheelchair" |
    "estimatedWorkoutEffortScore" |
    "flightsClimbed" |
    "nikeFuel" |
    "paddleSportsSpeed" |
    "physicalEffort" |
    "pushCount" |
    "rowingSpeed" |
    "runningPower" |
    "runningSpeed" |
    "stepCount" |
    "swimmingStrokeCount" |
    "underwaterDepth" |
    "workoutEffortScore" |
    "environmentalAudioExposure" |
    "environmentalSoundReduction" |
    "headphoneAudioExposure" |
    "atrialFibrillationBurden" |
    "heartRate" |
    "heartRateRecoveryOneMinute" |
    "heartRateVariabilitySDNN" |
    "peripheralPerfusionIndex" |
    "restingHeartRate" |
    "vo2Max" |
    "walkingHeartRateAverage" |
    "appleWalkingSteadiness" |
    "runningGroundContactTime" |
    "runningStrideLength" |
    "runningVerticalOscillation" |
    "sixMinuteWalkTestDistance" |
    "stairAscentSpeed" |
    "stairDescentSpeed" |
    "walkingAsymmetryPercentage" |
    "walkingDoubleSupportPercentage" |
    "walkingSpeed" |
    "walkingStepLength" |
    "dietaryBiotin" |
    "dietaryCaffeine" |
    "dietaryCalcium" |
    "dietaryCarbohydrates" |
    "dietaryChloride" |
    "dietaryCholesterol" |
    "dietaryChromium" |
    "dietaryCopper" |
    "dietaryEnergyConsumed" |
    "dietaryFatMonounsaturated" |
    "dietaryFatPolyunsaturated" |
    "dietaryFatSaturated" |
    "dietaryFatTotal" |
    "dietaryFiber" |
    "dietaryFolate" |
    "dietaryIodine" |
    "dietaryIron" |
    "dietaryMagnesium" |
    "dietaryManganese" |
    "dietaryMolybdenum" |
    "dietaryNiacin" |
    "dietaryPantothenicAcid" |
    "dietaryPhosphorus" |
    "dietaryPotassium" |
    "dietaryProtein" |
    "dietaryRiboflavin" |
    "dietarySelenium" |
    "dietarySodium" |
    "dietarySugar" |
    "dietaryThiamin" |
    "dietaryVitaminA" |
    "dietaryVitaminB12" |
    "dietaryVitaminB6" |
    "dietaryVitaminC" |
    "dietaryVitaminD" |
    "dietaryVitaminE" |
    "dietaryVitaminK" |
    "dietaryWater" |
    "dietaryZinc" |
    "bloodAlcoholContent" |
    "bloodPressureDiastolic" |
    "bloodPressureSystolic" |
    "insulinDelivery" |
    "numberOfAlcoholicBeverages" |
    "numberOfTimesFallen" |
    "timeInDaylight" |
    "uvExposure" |
    "waterTemperature" |
    "basalBodyTemperature" |
    "appleSleepingBreathingDisturbances" |
    "forcedExpiratoryVolume1" |
    "forcedVitalCapacity" |
    "inhalerUsage" |
    "oxygenSaturation" |
    "peakExpiratoryFlowRate" |
    "respiratoryRate" |
    "bloodGlucose" |
    "bodyTemperature"

  /**
   * This type defines the identifiers for various health-related categories.
   * @see {@link https://developer.apple.com/documentation/healthkit/hkcategorytypeidentifier}
   */
  type HealthCategoryType =
    "appleStandHour" |
    "environmentalAudioExposureEvent" |
    "headphoneAudioExposureEvent" |
    "highHeartRateEvent" |
    "irregularHeartRhythmEvent" |
    "lowCardioFitnessEvent" |
    "lowHeartRateEvent" |
    "mindfulSession" |
    "appleWalkingSteadinessEvent" |
    "handwashingEvent" |
    "toothbrushingEvent" |
    "bleedingAfterPregnancy" |
    "bleedingDuringPregnancy" |
    "cervicalMucusQuality" |
    "contraceptive" |
    "infrequentMenstrualCycles" |
    "intermenstrualBleeding" |
    "irregularMenstrualCycles" |
    "lactation" |
    "menstrualFlow" |
    "ovulationTestResult" |
    "persistentIntermenstrualBleeding" |
    "pregnancy" |
    "pregnancyTestResult" |
    "progesteroneTestResult" |
    "prolongedMenstrualPeriods" |
    "sexualActivity" |
    "sleepApneaEvent" |
    "sleepAnalysis" |
    "abdominalCramps" |
    "acne" |
    "appetiteChanges" |
    "bladderIncontinence" |
    "bloating" |
    "breastPain" |
    "chestTightnessOrPain" |
    "chills" |
    "constipation" |
    "coughing" |
    "diarrhea" |
    "dizziness" |
    "drySkin" |
    "fainting" |
    "fatigue" |
    "fever" |
    "generalizedBodyAche" |
    "hairLoss" |
    "headache" |
    "heartburn" |
    "hotFlashes" |
    "lossOfSmell" |
    "lossOfTaste" |
    "lowerBackPain" |
    "memoryLapse" |
    "moodChanges" |
    "nausea" |
    "nightSweats" |
    "pelvicPain" |
    "rapidPoundingOrFlutteringHeartbeat" |
    "runnyNose" |
    "shortnessOfBreath" |
    "sinusCongestion" |
    "skippedHeartbeat" |
    "sleepChanges" |
    "soreThroat" |
    "vaginalDryness" |
    "vomiting" |
    "wheezing"

  /**
   * This type defines the identifiers for various health-related correlation types.
   * Correlations are used to link related health data, such as linking food intake with blood pressure readings.
   * @see {@link https://developer.apple.com/documentation/healthkit/hkcorrelationtypeidentifier}
   */
  type HealthCorrelationType = "food" | "bloodPressure"

  type HealthDateInterval = {
    start: Date
    end: Date
    /**
     * Duration in seconds.
     */
    duration: number
  }

  enum HealthMetricPrefix {
    none = 0,
    femto = 13,
    pico = 1,
    nano = 2,
    micro = 3,
    milli = 4,
    centi = 5,
    deci = 6,
    deca = 7,
    hecto = 8,
    kilo = 9,
    mega = 10,
    giga = 11,
    tera = 12,
  }

  /**
   * This class provides an interface for health devices.
   * It allows you to access information about health devices, such as their unique identifier, manufacturer, model, hardware version, firmware version, software version, and user-facing name.
   */
  class HealthDevice {
    private constructor()
    /**
     * A unique identifier for the health device.
     * This identifier is used to distinguish the device from other health devices.
     */
    readonly udiDeviceIdentifier: string | null
    /**
     * The name of the health device.
     * This is a human-readable name that identifies the device.
     */
    readonly manufacturer: string | null
    /**
     * The model of the health device.
     */
    readonly model: string | null
    /**
     * The hardware version of the health device.
     */
    readonly hardwareVersion: string | null
    /**
     * The firmware version of the health device.
     */
    readonly firmwareVersion: string | null
    /**
     * The software version of the health device.
     */
    readonly softwareVersion: string | null
    /**
     * The user-facing name for the device.
     */
    readonly name: string | null
    /**
     * Returns a device object that represents the current device.
     */
    static local(): HealthDevice
  }

  /**
   * This class provides an interface for health sources.
   * It allows you to access information about health sources, such as the bundle identifier and name of the app that provides the health data.
   */
  class HealthSource {
    private constructor()
    /**
     * The bundle identifier of the health source.
     */
    readonly bundleIdentifier: string
    /**
     * The name of the health source.
     */
    readonly name: string
    /**
     * Returns a source object for the current app.
     */
    static forCurrentApp(): HealthSource
  }

  class HealthSourceRevision {
    private constructor()
    /**
     * The health source that this revision belongs to.
     * This is an instance of the HealthSource class, which provides information about the app that provides the health data.
     * The health source can be an app that records health data, such as a fitness tracker or a health monitoring app.
     * @see {@link https://developer.apple.com/documentation/healthkit/hksource}
     */
    readonly source: HealthSource
    /**
     * The version of the health source.
     * This is a string representation of the version, such as "1.0.0".
     */
    readonly version: string | null
    /**
     * The product type of the health source.
     */
    readonly productType: string | null
    /**
     * An object that identifies the operating system used to save a sample.
     */
    readonly operatingSystemVersion: {
      majorVersion: number
      minorVersion: number
      patchVersion: number
    }
  }

  /**
   * This class provides an interface for health units.
   * It allows you to create and manipulate various health-related units of measurement, such as grams, liters, meters, and more.
   * You can create units with specific prefixes, perform unit arithmetic (multiplication, division, exponentiation), and check for null units.
   * @see {@link https://developer.apple.com/documentation/healthkit/hkunit}
   */
  class HealthUnit {
    private constructor()

    /**
     * The raw value of the health unit, which is a string representation of the unit.
     * This string can include metric prefixes and is used to identify the unit in a human-readable format.
     * For example, "kg" for kilograms, "m" for meters, "L" for liters, etc.
     */
    readonly unitString: string
    /**
     * A boolean value that indicates whether the health unit is null.
     */
    readonly isNull: boolean
    /**
     * Creates a complex unit by multiplying the receiving unit with another unit.
     * @param other The other HealthUnit to compare with.
     * @return A new HealthUnit instance representing the result of the multiplication.
     */
    multiplied(other: HealthUnit): HealthUnit
    /**
     * Creates a complex unit by dividing the receiving unit by another unit.
     * @param other The other HealthUnit to compare with.
     * @return A new HealthUnit instance representing the result of the division.
     */
    divided(other: HealthUnit): HealthUnit
    /**
     * Raises the receiving unit to a specified power.
     * @param power The power to which the receiving unit is raised.
     * @return A new HealthUnit instance representing the result of the exponentiation.
     */
    raisedToPower(power: HealthMetricPrefix): HealthUnit
    /**
     * Creates a reciprocal unit by inverting the receiving unit.
     * The reciprocal of a unit is the inverse of that unit, which is useful for converting between different types of units.
     * For example, the reciprocal of "meters" is "1/meters", which can be used to represent "per meter".
     * @returns A new HealthUnit instance representing the reciprocal of the receiving unit.
     */
    reciprocal(): HealthUnit

    /**
     * Creates a HealthUnit instance from a string representation of the health unit.
     * This method parses the string and returns a HealthUnit instance that corresponds to the specified unit.
     * @returns A HealthUnit instance representing the specified unit.
     */
    static fromString(unitString: string): HealthUnit

    // Simple SI units and their prefixed variants
    static gram(): HealthUnit
    static gramUnit(prefix: HealthMetricPrefix): HealthUnit
    static ounce(): HealthUnit
    static pound(): HealthUnit
    static stone(): HealthUnit
    static moleUnit(molarMass: number): HealthUnit
    static moleUnitWithMetricPrefix(prefix: HealthMetricPrefix, molarMass: number): HealthUnit

    // Imperial length
    static meter(): HealthUnit
    static meterUnit(prefix: HealthMetricPrefix): HealthUnit
    static inch(): HealthUnit
    static foot(): HealthUnit
    static yard(): HealthUnit
    static mile(): HealthUnit

    // Volume
    static liter(): HealthUnit
    static literUnit(prefix: HealthMetricPrefix): HealthUnit
    static fluidOunceUS(): HealthUnit
    static fluidOunceImperial(): HealthUnit
    static cupUS(): HealthUnit
    static cupImperial(): HealthUnit
    static pintUS(): HealthUnit
    static pintImperial(): HealthUnit

    // Pressure
    static pascal(): HealthUnit
    static pascalUnit(prefix: HealthMetricPrefix): HealthUnit
    static millimeterOfMercury(): HealthUnit
    static inchesOfMercury(): HealthUnit
    static centimeterOfWater(): HealthUnit
    static atmosphere(): HealthUnit

    // Common time units
    static second(): HealthUnit
    static secondUnit(prefix: HealthMetricPrefix): HealthUnit
    static minute(): HealthUnit
    static hour(): HealthUnit
    static day(): HealthUnit

    // Energy
    static largeCalorie(): HealthUnit
    static smallCalorie(): HealthUnit
    static kilocalorie(): HealthUnit
    static joule(): HealthUnit
    static jouleUnit(prefix: HealthMetricPrefix): HealthUnit

    // Power
    static watt(): HealthUnit
    static wattUnit(prefix: HealthMetricPrefix): HealthUnit

    // Temperature
    static degreeCelsius(): HealthUnit
    static degreeFahrenheit(): HealthUnit
    static kelvin(): HealthUnit

    static hertz(): HealthUnit
    static hertzUnit(prefix: HealthMetricPrefix): HealthUnit

    static diopter(): HealthUnit
    static prismDiopter(): HealthUnit

    // Angle
    static degreeAngle(): HealthUnit
    static radianAngle(): HealthUnit
    static radianAngleUnit(prefix: HealthMetricPrefix): HealthUnit

    static siemen(): HealthUnit
    static siemenUnit(prefix: HealthMetricPrefix): HealthUnit

    static volt(): HealthUnit
    static voltUnit(prefix: HealthMetricPrefix): HealthUnit

    static internationalUnit(): HealthUnit

    static lux(): HealthUnit
    static luxUnit(prefix: HealthMetricPrefix): HealthUnit

    // Dimensionless
    static count(): HealthUnit
    static percent(): HealthUnit

    // Sound
    static decibelAWeightedSoundPressureLevel(): HealthUnit
    static decibelHearingLevel(): HealthUnit
  }

  /**
   * This class provides an interface for health statistics.
   * It allows you to retrieve and calculate various statistics related to health data, such as average quantities, sums, minimums, maximums, and durations.
   * The statistics are based on a specific health quantity type and a date range.
   * You can use this class to analyze health data over a specified period, such as daily, weekly, or monthly statistics.
   */
  class HealthStatistics {
    private constructor()
    /**
     * The identifier for the health quantity type that this statistics object represents.
     */
    readonly quantityType: HealthQuantityType

    readonly sources: HealthSource[] | null
    /**
     * The start of the time period included in these statistics.
     */
    readonly startDate: Date
    /**
     * The end of the time period included in these statistics.
     */
    readonly endDate: Date

    /**
     * Returns the total duration covering all the samples that match the query.
     * @param unit The unit in which to express the duration.
     * @param source An optional HealthSource to filter the samples by a specific source.
     * If provided, only samples from this source will be considered in the duration calculation.
     * If not provided, all samples matching the query will be considered.
     * @returns The total duration in the specified unit, or null if no samples match the query.
     */
    duration(unit: HealthUnit, source?: HealthSource): number | null
    /**
     * Returns the average quantity covering all the samples that match the query.
     * @param unit The unit in which to express the average quantity.
     * @param source An optional HealthSource to filter the samples by a specific source.
     * If provided, only samples from this source will be considered in the average calculation.
     * If not provided, all samples matching the query will be considered.
     * @returns The average quantity in the specified unit, or null if no samples match the query.
     */
    averageQuantity(unit: HealthUnit, source?: HealthSource): number | null
    /**
     * Returns the sum of all the samples that match the query.
     * @param unit The unit in which to express the sum of quantities.
     * @param source An optional HealthSource to filter the samples by a specific source.
     * If provided, only samples from this source will be considered in the sum calculation.
     * If not provided, all samples matching the query will be considered.
     * @return The sum of quantities in the specified unit, or null if no samples match the query.
     */
    sumQuantity(unit: HealthUnit, source?: HealthSource): number | null
    /**
     * Returns the minimum quantity covering all the samples that match the query.
     * @param unit The unit in which to express the minimum quantity.
     * @param source An optional HealthSource to filter the samples by a specific source.
     * If provided, only samples from this source will be considered in the minimum calculation.
     * If not provided, all samples matching the query will be considered.
     * @returns The minimum quantity in the specified unit, or null if no samples match the query.
     */
    minimumQuantity(unit: HealthUnit, source?: HealthSource): number | null
    /**
     * Returns the maximum quantity covering all the samples that match the query.
     * @param unit The unit in which to express the maximum quantity.
     * @param source An optional HealthSource to filter the samples by a specific source.
     * If provided, only samples from this source will be considered in the maximum calculation.
     * If not provided, all samples matching the query will be considered.
     * @returns The maximum quantity in the specified unit, or null if no samples match the
     */
    maximumQuantity(unit: HealthUnit, source?: HealthSource): number | null
    /**
     * Returns the most recent quantity covering all the samples that match the query.
     * The most recent quantity is the last recorded value within the specified date range.
     * If there are no samples in the specified date range, this method returns null.
     * @param unit The unit in which to express the most recent quantity.
     * @param source An optional HealthSource to filter the samples by a specific source.
     * If provided, only samples from this source will be considered in the most recent quantity calculation.
     * If not provided, all samples matching the query will be considered.
     * @return The most recent quantity in the specified unit, or null if no samples match the query.
     */
    mostRecentQuantity(unit: HealthUnit, source?: HealthSource): number | null
    /**
     * Returns the date interval of the most recent quantity covering all the samples that match the query.
     * The date interval represents the start and end dates of the most recent quantity sample.
     * @param source An optional HealthSource to filter the samples by a specific source.
     */
    mostRecentQuantityDateInterval(source?: HealthSource): HealthDateInterval | null
  }

  /**
   * This class provides an interface for health statistics collections.
   * It allows you to access collections of health statistics, which can include multiple health sources and statistics for different health quantity types.
   */
  class HealthStatisticsCollection {
    private constructor()
    sources(): HealthSource[]
    statistics(): HealthStatistics[]
    statisticsFor(date: Date): HealthStatistics | null
  }

  /**
   * This class provides an interface for health quantity samples.
   * 
   * It allows you to access individual health quantity samples, including their UUID, type, start and end dates, count, and metadata.
   * 
   * You can also retrieve the quantity value in a specified health unit.
   * 
   * This class is useful for working with specific health data points, such as a single measurement of heart rate, step count, or any other health quantity type.
   * @see {@link https://developer.apple.com/documentation/healthkit/hkquantitysample}
   */
  class HealthQuantitySample {
    private constructor()
    readonly uuid: string
    readonly quantityType: HealthQuantityType
    readonly startDate: Date
    readonly endDate: Date
    readonly count: number
    readonly metadata: Record<string, any> | null
    readonly device: HealthDevice | null
    readonly sourceRevision: HealthSourceRevision

    quantityValue(unit: HealthUnit): number

    /**
     * Creates a new HealthQuantitySample instance with the specified parameters.
     * @param options - An object containing the properties for creating a health quantity sample.
     * @param options.type - The type of health quantity sample to create.
     * @param options.startDate - The start date of the health quantity sample.
     * @param options.endDate - The end date of the health quantity sample.
     * @param options.value - The value of the health quantity sample.
     * @param options.unit - The unit of measurement for the health quantity sample.
     * @param options.metadata - Optional metadata associated with the health quantity sample.
     * @returns A new HealthQuantitySample instance if the parameters are valid, or null if the parameters are invalid.
     */
    static create(options: {
      type: HealthQuantityType
      startDate: Date
      endDate: Date
      value: number
      unit: HealthUnit
      metadata?: Record<string, any> | null
    }): HealthQuantitySample | null
  }

  /**
   * This class provides an interface for cumulative health quantity samples.
   * 
   * It allows you to access cumulative health quantity samples, which represent the total quantity of a specific health metric over a period of time.
   * 
   * The class includes properties such as UUID, quantity type, start and end dates, count, metadata, and whether the sample has an undetermined duration.
   * 
   * You can also retrieve the sum of the quantity in a specified health unit and the quantity value in a specified health unit.
   * 
   * This class is useful for working with cumulative health data,
   * such as total steps taken, total distance traveled, or any other cumulative health quantity type.
   * @see {@link https://developer.apple.com/documentation/healthkit/hkcumulativequantitysample}
   */
  class HealthCumulativeQuantitySample {
    private constructor()
    readonly uuid: string
    readonly quantityType: HealthQuantityType
    readonly startDate: Date
    readonly endDate: Date
    readonly count: number
    readonly metadata: Record<string, any> | null
    readonly hasUndeterminedDuration: boolean
    readonly device: HealthDevice | null
    readonly sourceRevision: HealthSourceRevision

    sumQuantity(unit: HealthUnit): number
    quantityValue(unit: HealthUnit): number
  }

  /**
   * This class provides an interface for discrete health quantity samples.
   * 
   * It allows you to access discrete health quantity samples, which represent individual measurements of a specific health metric taken at specific times.
   * 
   * The class includes properties such as UUID, quantity type, start and end dates, count, metadata, and the most recent quantity date interval.
   * 
   * You can also retrieve the quantity value in a specified health unit, as well as calculate the average, maximum, minimum, and most recent quantities in a specified health unit.
   * 
   * This class is useful for working with discrete health data,
   * such as individual heart rate measurements, step counts, or any other discrete health quantity type.
   * @see {@link https://developer.apple.com/documentation/healthkit/hkdiscretequantitysample}
   */
  class HealthDiscreteQuantitySample {
    private constructor()
    readonly uuid: string
    readonly quantityType: HealthQuantityType
    readonly startDate: Date
    readonly endDate: Date
    readonly count: number
    readonly metadata: Record<string, any> | null
    readonly mostRecentQuantityDateInterval: HealthDateInterval | null
    readonly device: HealthDevice | null
    readonly sourceRevision: HealthSourceRevision

    quantityValue(unit: HealthUnit): number
    averageQuantity(unit: HealthUnit): number
    maximumQuantity(unit: HealthUnit): number
    minimumQuantity(unit: HealthUnit): number
    mostRecentQuantity(unit: HealthUnit): number | null
  }

  /**
   * This class provides an interface for health category samples.
   * 
   * It allows you to access individual health category samples, which represent specific health events or conditions recorded over a period of time.
   * 
   * The class includes properties such as UUID, category type, start and end dates, value, and optional metadata.
   * 
   * You can use this class to work with various health category types, such as sleep analysis, menstrual flow, ovulation test results, and more.
   * Each sample represents a specific health event or condition, allowing you to track and analyze health data over time.
   * @see {@link https://developer.apple.com/documentation/healthkit/hkcategorysample}
   */
  class HealthCategorySample {
    private constructor()
    readonly uuid: string
    readonly categoryType: HealthCategoryType
    readonly startDate: Date
    readonly endDate: Date
    readonly value: number
    readonly metadata: Record<string, any> | null
    readonly device: HealthDevice | null
    readonly sourceRevision: HealthSourceRevision

    /**
     * Creates a new HealthCategorySample instance with the specified parameters.
     * @param options - An object containing the properties for creating a health category sample.
     * @param options.type - The type of health category sample to create.
     * @param options.startDate - The start date of the health category sample.
     * @param options.endDate - The end date of the health category sample.
     * @param options.value - The value of the health category sample, which can be one of several specific types such as appetite changes, apple stand hour, ovulation test result, etc.
     * @param options.metadata - Optional metadata associated with the health category sample.
     * @returns A new HealthCategorySample instance if the parameters are valid, or null if the parameters are invalid.
     */
    static create(options: {
      type: HealthCategoryType
      startDate: Date
      endDate: Date
      value: HealthCategoryValueAppetiteChanges | HealthCategoryValueAppleStandHour | HealthCategoryValueAppleWalkingSteadinessEvent | HealthCategoryValueCervicalMucusQuality | HealthCategoryValueContraceptive | HealthCategoryValueEnvironmentalAudioExposureEvent | HealthCategoryValueHeadphoneAudioExposureEvent | HealthCategoryValueLowCardioFitnessEvent | HealthCategoryValueOvulationTestResult | HealthCategoryValuePregnancyTestResult | HealthCategoryValuePresence | HealthCategoryValueProgesteroneTestResult | HealthCategoryValueSeverity | HealthCategoryValueSleepAnalysis | HealthCategoryValueVaginalBleeding
      metadata?: Record<string, any> | null
    }): HealthCategorySample | null
  }

  /**
   * This class provides an interface for health correlations.
   * 
   * It allows you to access health correlations, which are relationships between different health data types.
   * 
   * Correlations can link related health data, such as food intake with blood pressure readings or menstrual cycles with ovulation test results.
   * 
   * The class includes properties such as UUID, correlation type, start and end dates, optional metadata, and an array of samples.
   * 
   * You can use this class to work with various health correlation types, such as food correlations or blood pressure correlations.
   * 
   * Each correlation represents a relationship between different health data types, allowing you to analyze and understand health data in a more comprehensive way.
   * @see {@link https://developer.apple.com/documentation/healthkit/hkcorrelation}
   */
  class HealthCorrelation {
    private constructor()
    readonly uuid: string
    readonly correlationType: HealthCorrelationType
    readonly startDate: Date
    readonly endDate: Date
    readonly metadata: Record<string, any> | null
    readonly samples: (HealthQuantitySample | HealthCumulativeQuantitySample | HealthDiscreteQuantitySample | HealthCategorySample)[]
    readonly device: HealthDevice | null
    readonly sourceRevision: HealthSourceRevision
    /**
     * Because `HealthCumulativeQuantitySample` and `HealthDiscreteQuantitySample` are both subclasses of `HealthQuantitySample`, this property can contain samples of all three types.
     */
    readonly quantitySamples: HealthQuantitySample[]
    readonly cumulativeQuantitySamples: HealthCumulativeQuantitySample[]
    readonly discreteQuantitySamples: HealthDiscreteQuantitySample[]
    readonly categorySamples: HealthCategorySample[]

    /**
     * Creates a new HealthCorrelation instance with the specified parameters.
     * @param options - An object containing the properties for creating a health correlation.
     * @param options.type - The type of health correlation to create.
     * @param options.startDate - The start date of the health correlation.
     * @param options.endDate - The end date of the health correlation.
     * @param options.metadata - Optional metadata associated with the health correlation.
     * @param options.objects - An array of health samples that are part of the correlation.
     * @returns A new HealthCorrelation instance if the parameters are valid, or null if the parameters are invalid.
     */
    static create(options: {
      type: HealthCorrelationType
      startDate: Date
      endDate: Date
      metadata?: Record<string, any> | null
      objects: (HealthQuantitySample | HealthCategorySample)[]
    }): HealthCorrelation | null
  }

  /**
   * This enum defines the types of health workout events.
   */
  enum HealthWorkoutEventType {
    pause = 1,
    resume = 2,
    lap = 3,
    marker = 4,
    motionPaused = 5,
    motionResumed = 6,
    segment = 7,
    pauseOrResumeRequest = 8,
  }

  /**
   * This enum defines the activity types for health workouts.
   */
  enum HealthWorkoutActivityType {
    americanFootball = 1,
    archery = 2,
    australianFootball = 3,
    badminton = 4,
    baseball = 5,
    basketball = 6,
    bowling = 7,
    boxing = 8,
    climbing = 9,
    cricket = 10,
    crossTraining = 11,
    curling = 12,
    cycling = 13,
    dance = 14,
    danceInspiredTraining = 15,
    elliptical = 16,
    equestrianSports = 17,
    fencing = 18,
    fishing = 19,
    functionalStrengthTraining = 20,
    golf = 21,
    gymnastics = 22,
    handball = 23,
    hiking = 24,
    hockey = 25,
    hunting = 26,
    lacrosse = 27,
    martialArts = 28,
    mindAndBody = 29,
    mixedMetabolicCardioTraining = 30,
    paddleSports = 31,
    play = 32,
    preparationAndRecovery = 33,
    racquetball = 34,
    rowing = 35,
    rugby = 36,
    running = 37,
    sailing = 38,
    skatingSports = 39,
    snowSports = 40,
    soccer = 41,
    softball = 42,
    squash = 43,
    stairClimbing = 44,
    surfingSports = 45,
    swimming = 46,
    tableTennis = 47,
    tennis = 48,
    trackAndField = 49,
    traditionalStrengthTraining = 50,
    volleyball = 51,
    walking = 52,
    waterFitness = 53,
    waterPolo = 54,
    waterSports = 55,
    wrestling = 56,
    yoga = 57,
    barre = 58,
    coreTraining = 59,
    crossCountrySkiing = 60,
    downhillSkiing = 61,
    flexibility = 62,
    highIntensityIntervalTraining = 63,
    jumpRope = 64,
    kickboxing = 65,
    pilates = 66,
    snowboarding = 67,
    stairs = 68,
    stepTraining = 69,
    wheelchairWalkPace = 70,
    wheelchairRunPace = 71,
    taiChi = 72,
    mixedCardio = 73,
    handCycling = 74,
    discSports = 75,
    fitnessGaming = 76,
    cardioDance = 77,
    socialDance = 78,
    pickleball = 79,
    cooldown = 80,
    swimBikeRun = 82,
    transition = 83,
    underwaterDiving = 84,
    other = 3000,
  }

  /**
   * This class provides an interface for health workout events.
   * 
   * It allows you to access individual workout events, which represent specific actions or milestones during a workout session.
   * The class includes properties such as type, date interval, and optional metadata.
   * 
   * You can use this class to track and analyze workout events, such as pauses, resumes, laps, markers, and motion events.
   * 
   * Each event represents a specific action taken during a workout, allowing you to gain insights into workout performance and progress.
   * @see {@link https://developer.apple.com/documentation/healthkit/hkworkoutevent}
   */
  class HealthWorkoutEvent {
    private constructor()
    readonly type: HealthWorkoutEventType
    readonly dateInterval: HealthDateInterval
    readonly metadata: Record<string, any> | null
  }

  /**
   * This class provides an interface for health workouts.
   * 
   * It allows you to access individual workouts, which represent a complete workout session with specific activity types, start and end dates, duration, and optional metadata.
   * 
   * The class includes properties such as UUID, workout activity type, start and end dates, duration, metadata, and an array of workout events.
   * 
   * You can use this class to track and analyze workouts, including the type of activity performed, the duration of the workout, and any associated events.
   * Each workout represents a complete session of physical activity, allowing you to monitor fitness progress and performance over time.
   * @see {@link https://developer.apple.com/documentation/healthkit/hkworkout}
   */
  class HealthWorkout {
    private constructor()
    readonly uuid: string
    readonly workoutActivityType: HealthWorkoutActivityType
    readonly startDate: Date
    readonly endDate: Date
    readonly duration: number
    readonly metadata: Record<string, any> | null
    readonly device: HealthDevice | null
    readonly sourceRevision: HealthSourceRevision
    readonly workoutEvents: HealthWorkoutEvent[] | null
    readonly allStatistics: Record<HealthQuantityType, HealthStatistics | null>
  }

  /**
   * This class provides an interface for health heartbeat series samples.
   * 
   * It allows you to access individual heartbeat series samples, which represent a series of heart rate measurements taken over a period of time.
   * 
   * The class includes properties such as UUID, sample type, start and end dates, count, and optional metadata.
   * 
   * You can use this class to track and analyze heart rate data, including the heart rate at specific times and any associated metadata.
   * Each heartbeat series sample represents a collection of heart rate measurements, allowing you to monitor heart health and fitness over time.
   * @see {@link https://developer.apple.com/documentation/healthkit/hkheartbeatseriessample}
   */
  class HealthHeartbeatSeriesSample {
    private constructor()
    readonly uuid: string
    readonly sampleType: string
    readonly startDate: Date
    readonly endDate: Date
    readonly count: number
    readonly metadata: Record<string, any> | null
    readonly device: HealthDevice | null
    readonly sourceRevision: HealthSourceRevision
  }

  /**
   * This enum defines the modes for health activity move summaries.
   */
  enum HealthActivityMoveMode {
    activeEnergy = 1,
    appleMoveTime = 2,
  }

  /**
   * This class provides an interface for health activity summaries.
   * 
   * It allows you to access daily summaries of health activity, including active energy burned, exercise time, stand hours, and more.
   */
  class HealthActivitySummary {
    private constructor()
    readonly dateComponents: DateComponents
    readonly activityMoveMode: HealthActivityMoveMode

    activeEnergyBurned(unit: HealthUnit): number
    activeEnergyBurnedGoal(unit: HealthUnit): number
    appleMoveTime(unit: HealthUnit): number
    appleMoveTimeGoal(unit: HealthUnit): number
    appleExerciseTime(unit: HealthUnit): number
    appleExerciseTimeGoal(unit: HealthUnit): number
    appleStandHours(unit: HealthUnit): number
    appleStandHoursGoal(unit: HealthUnit): number
  }

  enum HealthCategoryValueAppetiteChanges {
    unspecified = 0,
    noChange = 1,
    decreased = 2,
    increased = 3,
  }

  enum HealthCategoryValueAppleStandHour {
    stood = 0,
    idle = 1,
  }

  enum HealthCategoryValueAppleWalkingSteadinessEvent {
    initialLow = 1,
    initialVeryLow = 2,
    repeatLow = 3,
    repeatVeryLow = 4,
  }

  enum HealthCategoryValueCervicalMucusQuality {
    dry = 1,
    sticky = 2,
    creamy = 3,
    watery = 4,
    eggWhite = 5,
  }

  enum HealthCategoryValueContraceptive {
    unspecified = 1,
    implant = 2,
    injection = 3,
    intrauterineDevice = 4,
    intravaginalRing = 5,
    oral = 6,
    patch = 7,
  }

  enum HealthCategoryValueEnvironmentalAudioExposureEvent {
    momentaryLimit = 1
  }

  enum HealthCategoryValueHeadphoneAudioExposureEvent {
    sevenDayLimit = 1
  }

  enum HealthCategoryValueLowCardioFitnessEvent {
    lowFitness = 1
  }

  enum HealthCategoryValueOvulationTestResult {
    negative = 1,
    luteinizingHormoneSurge = 2,
    indeterminate = 3,
    estrogenSurge = 4,
  }

  enum HealthCategoryValuePregnancyTestResult {
    negative = 1,
    positive = 2,
    indeterminate = 3,
  }

  enum HealthCategoryValuePresence {
    present = 0,
    notPresent = 1,
  }

  enum HealthCategoryValueProgesteroneTestResult {
    negative = 1,
    positive = 2,
    indeterminate = 3,
  }

  enum HealthCategoryValueSeverity {
    unspecified = 0,
    notPresent = 1,
    mild = 2,
    moderate = 3,
    severe = 4,
  }

  enum HealthCategoryValueSleepAnalysis {
    inBed = 0,
    asleepUnspecified = 1,
    awake = 2,
    asleepCore = 3,
    asleepDeep = 4,
    asleepREM = 5,
  }

  /**
   * @requires iOS 18.0
   */
  enum HealthCategoryValueVaginalBleeding {
    unspecified = 1,
    light = 2,
    medium = 3,
    heavy = 4,
    none = 5,
  }

  /**
   * This type defines the identifiers for various health-related quantity types.
   * @see {@link https://developer.apple.com/documentation/healthkit/hkstatisticsoptions}
   */
  type HealthStatisticsOptions = "cumulativeSum" | "discreteAverage" | "discreteMax" | "discreteMin" | "mostRecent" | "duration" | "separateBySource"

  enum HealthBiologicalSex {
    notSet = 0,
    female = 1,
    male = 2,
    other = 3,
  }

  enum HealthBloodType {
    notSet = 0,
    aPositive = 1,
    aNegative = 2,
    bPositive = 3,
    bNegative = 4,
    abPositive = 5,
    abNegative = 6,
    oPositive = 7,
    oNegative = 8,
  }

  enum HealthFitzpatrickSkinType {
    notSet = 0,
    I = 1,
    II = 2,
    III = 3,
    IV = 4,
    V = 5,
    VI = 6,
  }

  enum HealthWheelchairUse {
    notSet = 0,
    no = 1,
    yes = 2,
  }

  /**
   * The manufactured form of a medication.
   * @see {@link https://developer.apple.com/documentation/healthkit/hkmedicationgeneralform}
   */
  type HealthMedicationGeneralForm =
    | "capsule"
    | "cream"
    | "device"
    | "drops"
    | "foam"
    | "gel"
    | "inhaler"
    | "injection"
    | "liquid"
    | "lotion"
    | "ointment"
    | "patch"
    | "powder"
    | "spray"
    | "suppository"
    | "tablet"
    | "topical"
    | "unknown"

  /**
   * The status the system assigns to a logged medication dose event.
   * - `notInteracted`: The person didn't interact with a scheduled medication reminder.
   * - `notificationNotSent`: The system failed to deliver a scheduled medication notification.
   * - `snoozed`: The person snoozed a scheduled medication notification.
   * - `taken`: The person logged that they took the medication dose.
   * - `skipped`: The person logged that they skipped the medication dose.
   * - `notLogged`: The person undid a previously logged medication status.
   */
  type HealthMedicationDoseEventLogStatus =
    | "notInteracted"
    | "notificationNotSent"
    | "snoozed"
    | "taken"
    | "skipped"
    | "notLogged"

  /**
   * The kind of schedule the system associates with a logged medication dose event.
   * - `asNeeded`: The person logged this dose event ad-hoc, outside of any scheduled reminder.
   * - `schedule`: The person logged this dose event in response to a scheduled medication reminder.
   */
  type HealthMedicationDoseEventScheduleType = "asNeeded" | "schedule"

  /**
   * A clinical coding that links a medication to an external medical terminology system, such as RxNorm.
   * @see {@link https://developer.apple.com/documentation/healthkit/hkclinicalcoding}
   */
  class HealthClinicalCoding {
    private constructor()
    /**
     * The terminology system the coding belongs to, for example `"http://www.nlm.nih.gov/research/umls/rxnorm"`.
     */
    readonly system: string
    /**
     * The version of the terminology system, if any.
     */
    readonly version: string | null
    /**
     * The code that identifies the medication within the terminology system.
     */
    readonly code: string
  }

  /**
   * A specific medication concept, such as ibuprofen or insulin.
   * @see {@link https://developer.apple.com/documentation/healthkit/hkmedicationconcept}
   */
  class HealthMedicationConcept {
    private constructor()
    /**
     * A stable identifier for the medication concept. The same medication produces the same
     * identifier across devices, so you can use it to compare medications, or pass it to
     * `Health.queryMedicationDoseEvents` via `medicationConceptIdentifiers` to fetch the doses of a medication.
     */
    readonly identifier: string
    /**
     * The display name for the medication, as the person entered or selected it.
     */
    readonly displayText: string
    /**
     * The general manufactured form of the medication, such as `"tablet"`, `"capsule"`, or `"injection"`.
     */
    readonly generalForm: HealthMedicationGeneralForm
    /**
     * The related clinical codings for the medication, such as RxNorm codes.
     */
    readonly relatedCodings: HealthClinicalCoding[]
  }

  /**
   * A medication a person is tracking in the Health app, together with the details they can customize.
   * Requires iOS 26.0 or later.
   * @see {@link https://developer.apple.com/documentation/healthkit/hkuserannotatedmedication}
   */
  class HealthUserAnnotatedMedication {
    private constructor()
    /**
     * The nickname the person added to the medication, if any.
     */
    readonly nickname: string | null
    /**
     * Whether the medication is in the archived section of the Health app (finished or no longer taken).
     */
    readonly isArchived: boolean
    /**
     * Whether the person set up a reminders schedule for the medication. Scheduled medications can still be taken as needed.
     */
    readonly hasSchedule: boolean
    /**
     * The specific medication concept the person is tracking.
     */
    readonly medication: HealthMedicationConcept
  }

  /**
   * A logged dose of a medication — taken, skipped, snoozed, or otherwise.
   * Requires iOS 26.0 or later.
   * @see {@link https://developer.apple.com/documentation/healthkit/hkmedicationdoseevent}
   */
  class HealthMedicationDoseEvent {
    private constructor()
    /**
     * The UUID of the dose event sample.
     */
    readonly uuid: string
    /**
     * The start date of the dose event.
     */
    readonly startDate: Date
    /**
     * The end date of the dose event.
     */
    readonly endDate: Date
    /**
     * The metadata dictionary attached to the dose event, if any.
     */
    readonly metadata: Record<string, any> | null
    /**
     * The device that generated the dose event, if any.
     */
    readonly device: HealthDevice | null
    /**
     * The source revision that generated the dose event.
     */
    readonly sourceRevision: HealthSourceRevision
    /**
     * Whether the dose was logged ad-hoc (`"asNeeded"`) or in response to a scheduled reminder (`"schedule"`).
     */
    readonly scheduleType: HealthMedicationDoseEventScheduleType
    /**
     * The identifier of the medication concept this dose event belongs to. Matches `HealthMedicationConcept.identifier`.
     */
    readonly medicationConceptIdentifier: string
    /**
     * The date and time the person was scheduled to take the medication. Non-null only for scheduled dose events.
     */
    readonly scheduledDate: Date | null
    /**
     * The dose quantity the person was expected to take, based on their schedule. Non-null only for scheduled dose events.
     */
    readonly scheduledDoseQuantity: number | null
    /**
     * The dose quantity the person reported as taken.
     */
    readonly doseQuantity: number | null
    /**
     * The log status the system assigned to this dose event.
     */
    readonly logStatus: HealthMedicationDoseEventLogStatus
    /**
     * The unit associated with the dose quantity.
     */
    readonly unit: HealthUnit
  }

  namespace Health {
    /**
     * Indicates whether health data is available on the device.
     */
    const isHealthDataAvailable: boolean

    /**
     * Reads the user’s date of birth as date components.
     * @returns A promise that resolves to a DateComponents object representing the user's date of birth.
     * @throws Will throw an error if the date of birth is not available or if there is an issue reading it.
     */
    function dateOfBirth(): Promise<DateComponents>
    /**
     * Reads user's biological sex.
     * @returns A promise that resolves to the user's biological sex.
     * @throws Will throw an error if the biological sex is not available or if there is an issue reading it.
     */
    function biologicalSex(): Promise<HealthBiologicalSex>

    /**
     * Reads user's blood type.
     * @returns A promise that resolves to the user's blood type.
     * @throws Will throw an error if the blood type is not available or if there is an issue reading it.
     */
    function bloodType(): Promise<HealthBloodType>

    /**
     * Reads user's Fitzpatrick skin type.
     * @returns A promise that resolves to the user's Fitzpatrick skin type.
     * @throws Will throw an error if the Fitzpatrick skin type is not available or if there is an issue reading it.
     */
    function fitzpatrickSkinType(): Promise<HealthFitzpatrickSkinType>

    /**
     * Reads whether the user uses a wheelchair.
     * @returns A promise that resolves to the user's wheelchair use status.
     * @throws Will throw an error if the wheelchair use status is not available or if there is an issue reading it.
     */
    function wheelchairUse(): Promise<HealthWheelchairUse>

    /**
     * Reads the user's activity move mode.
     * The activity move mode indicates how the user prefers to track their activity, such as through active energy burned or Apple Move Time.
     * @returns A promise that resolves to the user's activity move mode.
     * @throws Will throw an error if the activity move mode is not available or if there is an issue reading it.
     */
    function activityMoveMode(): Promise<HealthActivityMoveMode>

    /**
     * Queries health quantity samples of a specific type.
     * @param quantityType The type of health quantity to query, e.g., "heartRate", "stepCount", etc.
     * @param options Optional parameters for the query, including:
     * - startDate: The start date for the query range.
     * - endDate: The end date for the query range.
     * - limit: The maximum number of samples to return.
     * - strictStartDate: If true, only samples that start exactly at the specified start date will be included.
     * - strictEndDate: If true, only samples that end exactly at the specified end date will be included.
     * - sortDescriptors: An array of sort descriptors to sort the results by specific keys such as "startDate", "endDate", or "count".
     * @returns A promise that resolves to an array of health quantity samples, which can include cumulative and discrete samples.
     */
    function queryQuantitySamples(
      quantityType: HealthQuantityType,
      options?: {
        startDate?: Date
        endDate?: Date
        limit?: number
        strictStartDate?: boolean
        strictEndDate?: boolean
        sortDescriptors?: Array<{
          key: "startDate" | "endDate" | "count"
          order?: "forward" | "reverse"
        }>
      }
    ): Promise<Array<HealthQuantitySample | HealthCumulativeQuantitySample | HealthDiscreteQuantitySample>>

    /**
     * Queries health statistics for a specific quantity type over a date range.
     * @param categoryType The type of health category to query, e.g., "sleepAnalysis", "menstrualFlow", etc.
     * @param options Optional parameters for the query, including:
     * - startDate: The start date for the query range.
     * - endDate: The end date for the query range.
     * - limit: The maximum number of samples to return.
     * - strictStartDate: If true, only samples that start exactly at the specified start date will be included.
     * - strictEndDate: If true, only samples that end exactly at the specified end date will be included.
     * - sortDescriptors: An array of sort descriptors to sort the results by specific keys such as "startDate", "endDate", or "value".
     * @returns A promise that resolves to an array of health category samples.
     * Each sample represents a specific health event or condition, such as sleep analysis, menstrual flow, or ovulation test results.
     * The samples can include metadata and are sorted according to the specified sort descriptors.
     * @see {@link https://developer.apple.com/documentation/healthkit/hkcategorysample}
     */
    function queryCategorySamples(
      categoryType: HealthCategoryType,
      options?: {
        startDate?: Date
        endDate?: Date
        limit?: number
        strictStartDate?: boolean
        strictEndDate?: boolean
        sortDescriptors?: Array<{
          key: "startDate" | "endDate" | "value"
          order?: "forward" | "reverse"
        }>
      }
    ): Promise<HealthCategorySample[]>

    /**
     * Queries health characteristics for the device.
     * @param correlationType The type of health correlation to query, e.g., "food", "bloodPressure", etc.
     * @param options Optional parameters for the query, including:
     * - startDate: The start date for the query range.
     * - endDate: The end date for the query range.
     * - limit: The maximum number of correlations to return.
     * - strictStartDate: If true, only correlations that start exactly at the specified start date will be included.
     * - strictEndDate: If true, only correlations that end exactly at the specified end date will be included.
     * - sortDescriptors: An array of sort descriptors to sort the results by specific keys such as "startDate" or "endDate".
     * @returns A promise that resolves to an array of health correlations.
     * Each correlation represents a relationship between different health data types, such as food intake and blood pressure readings.
     * The correlations can include metadata and are sorted according to the specified sort descriptors.
     * @see {@link https://developer.apple.com/documentation/healthkit/hkcorrelation}
     */
    function queryCorrelations(
      correlationType: HealthCorrelationType,
      options?: {
        startDate?: Date
        endDate?: Date
        limit?: number
        strictStartDate?: boolean
        strictEndDate?: boolean
        sortDescriptors?: Array<{
          key: "startDate" | "endDate"
          order?: "forward" | "reverse"
        }>
      }
    ): Promise<HealthCorrelation[]>

    /**
     * Queries health statistics for a specific quantity type over a date range.
     * This method retrieves statistics such as average, sum, minimum, maximum, and most recent quantities,
     * as well as the total duration covering all samples that match the query.
     * @param quantityType The type of health quantity to query, e.g., "stepCount", "heartRate", etc.
     * @param options Optional parameters for the query, including:
     * - startDate: The start date for the query range.
     * - endDate: The end date for the query range.
     * - strictStartDate: If true, only statistics that start exactly at the specified start date will be included.
     * - strictEndDate: If true, only statistics that end exactly at the specified end date will be included.
     * - statisticsOptions: An array of statistics options to specify which statistics to include in the query.
     *   The options can include "cumulativeSum", "discreteAverage", "discreteMax", "discreteMin", "mostRecent", "duration", and "separateBySource".
     * @returns A promise that resolves to a HealthStatistics object containing statistics for the specified quantity type.
     * @see {@link https://developer.apple.com/documentation/healthkit/hkstatistics}
     */
    function queryStatistics(
      quantityType: HealthQuantityType,
      options?: {
        startDate?: Date
        endDate?: Date
        strictStartDate?: boolean
        strictEndDate?: boolean
        statisticsOptions?: HealthStatisticsOptions | Array<HealthStatisticsOptions>
      }
    ): Promise<HealthStatistics | null>

    /**
     * 
     * @param quantityType The type of health quantity to query, e.g., "stepCount", "heartRate", etc.
     * @param options Optional parameters for the query.
     * @param options.startDate The start date for the query range.
     * @param options.endDate The end date for the query range.
     * @param options.strictStartDate If true, only statistics that start exactly at the specified start date will be included.
     * @param options.strictEndDate If true, only statistics that end exactly at the specified end date will be included.
     * @param options.statisticsOptions An array of statistics options to specify which statistics to include in the query.
     *   The options can include "cumulativeSum", "discreteAverage", "discreteMax", "discreteMin",
     *   "mostRecent", "duration", and "separateBySource".
     * @param options.anchorDate The anchor date for the query, which is used to align the statistics collection with specific intervals.
     * @param options.intervalComponents The date components that define the interval for the statistics collection,
     *   such as day, week, month, etc.
     * @returns A promise that resolves to a HealthStatisticsCollection object containing statistics for the specified quantity type.
     * The collection includes statistics for each interval defined by the anchor date and interval components.
     * @see {@link https://developer.apple.com/documentation/healthkit/hkstatisticscollection}
     */
    function queryStatisticsCollection(
      quantityType: HealthQuantityType,
      options: {
        startDate?: Date
        endDate?: Date
        strictStartDate?: boolean
        strictEndDate?: boolean
        statisticsOptions?: HealthStatisticsOptions | Array<HealthStatisticsOptions>
        anchorDate: Date
        intervalComponents: DateComponents
      }
    ): Promise<HealthStatisticsCollection>

    /**
     * Queries health statistics for a specific quantity type over a date range.
     * @param options Optional parameters for the query, including:
     * - startDate: The start date for the query range.
     * - endDate: The end date for the query range.
     * - limit: The maximum number of activity summaries to return.
     * - strictStartDate: If true, only summaries that start exactly at the specified start date will be included.
     * - strictEndDate: If true, only summaries that end exactly at the specified end date will be included.
     * - sortDescriptors: An array of sort descriptors to sort the results by specific keys such as "startDate" or "endDate".
     * - requestPermissions: An array of health quantity types for which to request permissions before querying. You must request permissions for the types you want to query. Default only requests permissions for the workout activity type.
     * @returns A promise that resolves to an array of health activity summaries.
     * Each summary represents a daily summary of health activity, including active energy burned, exercise time, stand hours, and more.
     * The summaries can include metadata and are sorted according to the specified sort descriptors.
     * @see {@link https://developer.apple.com/documentation/healthkit/hkactivitysummary}
     */
    function queryWorkouts(
      options?: {
        startDate?: Date
        endDate?: Date
        limit?: number
        strictStartDate?: boolean
        strictEndDate?: boolean
        sortDescriptors?: Array<{
          key: "startDate" | "endDate" | "duration"
          order?: "forward" | "reverse"
        }>
        requestPermissions?: HealthQuantityType[]
      }
    ): Promise<HealthWorkout[]>

    /**
     * Queries health heartbeat series samples.
     * @param options Optional parameters for the query, including:
     * - startDate: The start date for the query range.
     * - endDate: The end date for the query range.
     * - limit: The maximum number of heartbeat series samples to return.
     * - strictStartDate: If true, only samples that start exactly at the specified start date will be included.
     * - strictEndDate: If true, only samples that end exactly at the specified end date will be included.
     * - sortDescriptors: An array of sort descriptors to sort the results by specific keys such as "startDate", "endDate", or "count".
     * - requestPermissions: An array of health quantity types for which to request permissions before querying. You must request permissions for the types you want to query. Default only requests permissions for the `heartbeat`, `heartRateVariabilitySDNN` and `heartRate` types.
     * @returns A promise that resolves to an array of health heartbeat series samples.
     * Each sample represents a series of heart rate measurements taken over a period of time.
     * The samples can include metadata and are sorted according to the specified sort descriptors.
     * @see {@link https://developer.apple.com/documentation/healthkit/hkheartbeatseriessample}
     */
    function queryHeartbeatSeriesSamples(
      options?: {
        startDate?: Date
        endDate?: Date
        limit?: number
        strictStartDate?: boolean
        strictEndDate?: boolean
        sortDescriptors?: Array<{
          key: "startDate" | "endDate" | "count"
          order?: "forward" | "reverse"
        }>
        requestPermissions?: HealthQuantityType[]
      }
    ): Promise<HealthHeartbeatSeriesSample[]>

    /**
     * Queries health activity summaries for a specific date range.
     * @param options Optional parameters for the query, including:
     * - start: The start date for the query range, specified as a DateComponents object.
     * - end: The end date for the query range, specified as a DateComponents object.
     * @returns A promise that resolves to an array of health activity summaries.
     * Each summary represents a daily summary of health activity, including active energy burned, exercise time, stand hours, and more.
     * The summaries can include metadata and are sorted by date.
     * @see {@link https://developer.apple.com/documentation/healthkit/hkactivitysummary}
     */
    function queryActivitySummaries(
      options?: {
        start: DateComponents
        end: DateComponents
      }
    ): Promise<HealthActivitySummary[]>

    /**
     * Saves a health quantity sample to the HealthKit store.
     * @param quantitySample The health quantity sample to save.
     * @returns A promise that resolves when the quantity sample is successfully saved.
     * @throws An error if the quantity sample cannot be saved.
     */
    function saveQuantitySample(
      quantitySample: HealthQuantitySample
    ): Promise<void>

    /**
     * Saves a health cumulative quantity sample to the HealthKit store.
     * @param categorySample The health category sample to save.
     * @returns A promise that resolves when the category sample is successfully saved.
     * @throws An error if the category sample cannot be saved.
     */
    function saveCategorySample(
      categorySample: HealthCategorySample
    ): Promise<void>

    /**
     * Saves a health correlation to the HealthKit store.
     * @param correlation The health correlation to save.
     * @returns A promise that resolves when the correlation is successfully saved.
     * @throws An error if the correlation cannot be saved.
     */
    function saveCorrelation(
      correlation: HealthCorrelation
    ): Promise<void>

    /**
     * Deletes a health object from the HealthKit store.
     * @param object The health object to delete, which can be a `HealthQuantitySample`,
     * `HealthCumulativeQuantitySample`, `HealthDiscreteQuantitySample`, `HealthCategorySample`,
     * `HealthCorrelation`, `HealthWorkout`, or `HealthHeartbeatSeriesSample`.
     * @returns A promise that resolves when the object is successfully deleted.
     * @throws An error if the object cannot be deleted.
     */
    function deleteObject(
      object: HealthQuantitySample | HealthCumulativeQuantitySample | HealthDiscreteQuantitySample | HealthCategorySample | HealthCorrelation | HealthWorkout | HealthHeartbeatSeriesSample
    ): Promise<void>

    /**
     * Queries the medications a person is tracking in the Health app.
     *
     * Automatically asks the person to choose which medications Scripting may read. Access also
     * covers their dose events. Later queries may show medication selection again. Empty results
     * do not indicate whether read access was granted. Closing selection may return an empty result;
     * request failures reject the promise.
     *
     * Requires iOS 26.0 or later.
     * @param options Optional parameters for the query, including:
     * - isArchived: If set, only returns medications whose archived state matches (archived medications are finished or no longer taken).
     * - hasSchedule: If set, only returns medications whose schedule state matches (whether a reminders schedule is set up).
     * - limit: The maximum number of medications to return.
     * @returns A promise that resolves to an array of the person's tracked medications.
     * @see {@link https://developer.apple.com/documentation/healthkit/hkuserannotatedmedication}
     */
    function queryMedications(
      options?: {
        isArchived?: boolean
        hasSchedule?: boolean
        limit?: number
      }
    ): Promise<HealthUserAnnotatedMedication[]>

    /**
     * Queries logged medication dose events (each time a medication was taken, skipped, snoozed, etc.).
     *
     * Automatically requests access to the selected medications, including their dose events.
     * Can be called without first querying medications. The system may show medication selection
     * again on later queries. Closing selection may return an empty result; request failures reject
     * the promise.
     *
     * Requires iOS 26.0 or later.
     * @param options Optional parameters for the query, including:
     * - startDate / endDate: The date range for the dose events.
     * - limit: The maximum number of dose events to return.
     * - strictStartDate / strictEndDate: Whether the range bounds match exactly.
     * - sortDescriptors: How to sort the results by "startDate" or "endDate".
     * - statuses: If set, only returns dose events whose log status is one of the given values.
     * - scheduledStartDate / scheduledEndDate: If set, only returns scheduled dose events whose scheduled time falls within the window.
     * - medicationConceptIdentifiers: If set, only returns dose events belonging to the given medications (use `HealthMedicationConcept.identifier`).
     * @returns A promise that resolves to an array of medication dose events.
     * @see {@link https://developer.apple.com/documentation/healthkit/hkmedicationdoseevent}
     */
    function queryMedicationDoseEvents(
      options?: {
        startDate?: Date
        endDate?: Date
        limit?: number
        strictStartDate?: boolean
        strictEndDate?: boolean
        sortDescriptors?: Array<{
          key: "startDate" | "endDate"
          order?: "forward" | "reverse"
        }>
        statuses?: HealthMedicationDoseEventLogStatus[]
        scheduledStartDate?: Date
        scheduledEndDate?: Date
        medicationConceptIdentifiers?: string[]
      }
    ): Promise<HealthMedicationDoseEvent[]>

    /**
     * Retrieves the preferred units for a given array of health quantity types.
     * @param quantityTypes An array of health quantity types for which to retrieve preferred units.
     * @returns A promise that resolves to a record mapping each health quantity type to its preferred unit.
     * @throws An error if the preferred units cannot be retrieved.
     */
    function preferredUnits(quantityTypes: HealthQuantityType[]): Promise<Record<HealthQuantityType, HealthUnit>>
  }

  /**
   * This namespace provides functions for translating text between different languages.
   * It includes methods for translating individual texts as well as batches of texts.
   * Requires iOS 18.0 or later.
   */
  class Translation {
    constructor()

    /**
     * The shared instance of the Translation class for convenient access to translation methods.
     * This instance has been bind to a shared `translationHost` of the app, so you can use it directly when your script has no user interface.
     * @example
     * ```ts
     * const translatedText = await Translation.shared.translate({
     *   text: "Hello, world!",
     *   target: "es",
     *   source: "en"
     * })
     * console.log(translatedText) // "¡Hola, mundo!"
     * ```
     */
    static readonly shared: Translation

    /**
     * Translates a single text from the source language to the target language.
     * @param options An object containing the text to be translated, the target language, and optionally the source language.
     * @param options.text The text to be translated.
     * @param options.source The language the source content is in. If this is null, the session tries to identify the language and prompts the person to pick the source language if it’s unclear.
     * @param options.target The language to translate content into. A null value means the session picks a target according to the person’s `Device.preferredLanguages` and the source. 
     * @returns A promise that resolves to the translated text.
     * @throws An error if the translation fails.
     */
    translate(options: {
      text: string
      source?: string
      target?: string
    }): Promise<string>

    /**
     * Translates a batch of texts from the source language to the target language.
     * @param options An object containing the array of texts to be translated, the target language, and optionally the source language.
     * @param options.texts An array of texts to be translated.
     * @param options.source The language the source content is in. If this is null, the session tries to identify the language and prompts the person to pick the source language if it’s unclear.
     * @param options.target The language to translate content into. A null value means the session picks a target according to the person’s `Device.preferredLanguages` and the source. 
     * @returns A promise that resolves to an array of translated texts, in the same order as the input texts.
     * @throws An error if the translation fails.
     */
    translateBatch(options: {
      texts: string[]
      source?: string
      target?: string
    }): Promise<string[]>

    /**
     * Translates using already-installed languages without a translationHost or download UI.
     * Requires iOS/macOS 26+ and an explicit source language.
     * Rejects if the languages are unsupported or not installed. No automatic source detection.
     * If target is omitted, the system chooses it according to preferred languages and source.
     */
    translateInstalled(options: { text: string; source: string; target?: string }): Promise<string>

    /**
     * No-UI batch translation using already-installed languages. iOS/macOS 26+.
     * Results preserve input order, including duplicate texts. An empty batch returns [].
     * Requires source; rejects for unsupported/uninstalled languages. Does not request downloads.
     */
    translateInstalledBatch(options: { texts: string[]; source: string; target?: string }): Promise<string[]>

  }

  /**
   * This interface allows you to custom your own keyboard extension.
   */
  namespace CustomKeyboard {

    /**
     * Text input traits. You should use `useTraits()` to get the current traits instead of importing this type directly, the value will be updated when `textDidChange` or `selectionDidChange` event is emitted.
     * 
     *  - `autocapitalizationType`: The autocapitalization style for the text object.
     *  - `autocorrectionType`: The autocorrection style for the text object.
     *  - `inlinePredictionType`: The inline prediction style for the text object.
     *  - `spellCheckingType`: The spell-checking style for the text object.
     *  - `smartQuotesType`: The smart quotes style for the text object.
     *  - `smartDashesType`: The smart dashes style for the text object.
     *  - `smartInsertDeleteType`: The smart insert/delete style for the text object.
     *  - `keyboardType`: The keyboard type to be displayed for the text object.
     *  - `keyboardAppearance`: The appearance style of the keyboard for the text object.
     *  - `returnKeyType`: The return key type for the keyboard.
     *  - `enablesReturnKeyAutomatically`: A Boolean value that indicates whether the return key is automatically enabled when the user enters text.
     *  - `textContentType`: A string that describes the semantic meaning expected of the content in a text input area.
     */
    type TextInputTraits = {
      autocapitalizationType: 'default' | 'none' | 'words' | 'sentences' | 'allCharacters'
      autocorrectionType: 'default' | 'no' | 'yes'
      inlinePredictionType: 'default' | 'no' | 'yes'
      spellCheckingType: 'default' | 'no' | 'yes'
      smartQuotesType: 'default' | 'no' | 'yes'
      smartDashesType: 'default' | 'no' | 'yes'
      smartInsertDeleteType: 'default' | 'no' | 'yes'
      keyboardType: 'default' | 'asciiCapable' | 'numbersAndPunctuation' | 'url' | 'numberPad' | 'phonePad' | 'namePhonePad' | 'emailAddress' | 'decimalPad' | 'twitter' | 'webSearch' | 'asciiCapableNumberPad'
      keyboardAppearance: 'default' | 'dark' | 'light'
      returnKeyType: 'default' | 'go' | 'google' | 'join' | 'next' | 'route' | 'search' | 'send' | 'yahoo' | 'done' | 'emergencyCall' | 'continue'
      enablesReturnKeyAutomatically: boolean
      textContentType: "URL" |
      "namePrefix" |
      "name" |
      "nameSuffix" |
      "givenName" |
      "middleName" |
      "familyName" |
      "nickname" |
      "organizationName" |
      "jobTitle" |
      "location" |
      "fullStreetAddress" |
      "streetAddressLine1" |
      "streetAddressLine2" |
      "addressCity" |
      "addressCityAndState" |
      "addressState" |
      "postalCode" |
      "sublocality" |
      "countryName" |
      "username" |
      "password" |
      "newPassword" |
      "oneTimeCode" |
      "emailAddress" |
      "telephoneNumber" |
      "cellularEID" |
      "cellularIMEI" |
      "creditCardNumber" |
      "creditCardExpiration" |
      "creditCardExpirationMonth" |
      "creditCardExpirationYear" |
      "creditCardSecurityCode" |
      "creditCardType" |
      "creditCardName" |
      "creditCardGivenName" |
      "creditCardMiddleName" |
      "creditCardFamilyName" |
      "birthdate" |
      "birthdateDay" |
      "birthdateMonth" |
      "birthdateYear" |
      "dateTime" |
      "flightNumber" |
      "shipmentTrackingNumber"
    }

    /**
     * Metadata for a script that can run in the custom keyboard extension.
     */
    type KeyboardScriptInfo = {
      /**
       * The script's stable name.
       */
      name: string
      /**
       * The localized display name for the current device language.
       */
      localizedName: string
      /**
       * The SF Symbol name used by the script.
       */
      icon: string
      /**
       * The script color name.
       */
      color: string
    }

    const traits: TextInputTraits

    /**
     * All scripts that can run in the custom keyboard extension.
     */
    const allScripts: KeyboardScriptInfo[]

    /**
     * The text before the cursor, or null if there is no text before the cursor.
     */
    const textBeforeCursor: string | null
    /**
     * The text after the cursor, or null if there is no text after the cursor.
     */
    const textAfterCursor: string | null
    /**
     * The currently entered text.
     */
    const allText: string
    /**
     * The currently selected text, or null if there is no selected text.
     */
    const selectedText: string | null
    /**
     * A Boolean value that indicates whether the text input object has any text.
     */
    const hasText: boolean

    /**
     * A boolean value indicating whether the dictation key should be shown (true) or hidden (false).
     */
    var hasDictationKey: boolean

    /**
     * Dismisses the custom keyboard.
     */
    function dismiss(): void
    /**
     * Switches to the next keyboard in the list of enabled keyboards.
     */
    function nextKeyboard(): void
    /**
     * Dismisses the current keyboard script and runs another keyboard script by name.
     * @param scriptName The target script's stable name.
     * @param queryParameters Parameters passed to the target script, available as `Script.queryParameters`.
     */
    function switchToScript(scriptName: string, queryParameters?: Record<string, any>): Promise<void>
    /**
     * Dismisses the current keyboard script and runs the next available keyboard script.
     * @param queryParameters Parameters passed to the target script, available as `Script.queryParameters`.
     */
    function nextScript(queryParameters?: Record<string, any>): Promise<void>
    /**
     * Moves the cursor by the specified offset.
     * @param offset The number of characters to move the cursor. A positive value moves the cursor to the right, while a negative value moves it to the left.
     */
    function moveCursor(offset: number): void
    /**
     * Inserts the specified text at the current cursor position.
     * @param text The text to insert.
     */
    function insertText(text: string): void
    /**
     * Deletes a character before the current cursor position.
     */
    function deleteBackward(): void
    /**
     * Inserts the provided text and marks it to indicate that it’s part of an active input session.
     * @param text The text to be marked.
     * @param location The starting position of the marked text.
     * @param length The length of the marked text.
     */
    function setMarkedText(text: string, location: number, length: number): void
    /**
     * Unmarks the currently marked text.
     */
    function unmarkText(): void

    /**
     * Requests the system to adjust the height of the custom keyboard.
     * @param height The desired height in points.
     * Note: The system may ignore this request if the height is too small or too large.
     */
    function requestHeight(height: number): void

    /**
     * Sets the visibility of the custom keyboard's toolbar. The toolbar defaults to visible, and it is useful for debugging.
     * @param visible A boolean value indicating whether the toolbar should be visible (true) or hidden (false).
     */
    function setToolbarVisible(visible: boolean): void

    /**
     *  Play keyboard clicks sound.
     */
    function playInputClick(): void

    /**
     * Dismisses the currently presented custom keyboard script view
     * and returns to the Scripting keyboard home screen (script list).
     *
     * Use this method when you want to exit the active keyboard script
     * and allow the user to choose another script from the home screen.
     *
     * Example:
     * ```ts
     * CustomKeyboard.dismissToHome()
     * ```
     */
    function dismissToHome(): void

    /**
     * Adds an event listener for the specified event.
     * @param event Event name
     * @param listener Event listener
     */
    function addListener(event: 'textWillChange' | 'selectionWillChange', listener: () => void): void
    function addListener(event: 'textDidChange' | 'selectionDidChange', listener: (traits: TextInputTraits) => void): void

    /**
     * Removes an event listener for the specified event.
     * @param event Event name
     * @param listener Event listener
     */
    function removeListener(event: 'textWillChange' | 'selectionWillChange', listener: () => void): void
    function removeListener(event: 'textDidChange' | 'selectionDidChange', listener: (traits: TextInputTraits) => void): void

    /**
     * Removes all event listeners for the specified event.
     * @param event Event name
     */
    function removeAllListeners(event: 'textWillChange' | 'selectionWillChange' | 'textDidChange' | 'selectionDidChange'): void

    /**
     * A hook to get the current text input traits. The returned value will be updated when `textDidChange` or `selectionDidChange` event is emitted.
     * @returns The current text input traits.
     */
    function useTraits(): TextInputTraits

    /**
     * Presents a custom keyboard interface using the provided virtual node.
     * This method can only be called once during the keyboard's lifecycle.
     * @param node The root virtual node representing the custom keyboard UI.
     */
    function present(node: VirtualNode): void

  }

  /**
   * Access the current Translation UI Provider session and present a scripted UI.
   * @available iOS 18.4+
   */
  namespace TranslationUIProvider {

    /**
     * The source text selected by the host app, or null when unavailable.
     */
    const inputText: string | null

    /**
     * Indicates whether the host app allows replacing the original text with a translation.
     */
    const allowsReplacement: boolean

    /**
     * Requests the system sheet to expand.
     */
    function expandSheet(): void

    /**
     * Finishes the current translation session and optionally returns translated text to the host.
     * Pass `null` or omit the parameter to close without replacement.
     */
    function finish(translation?: string | null): void

    /**
     * Presents the scripted translation UI.
     */
    function present(node: VirtualNode): void
  }

  type BluetoothCharacteristicProperty =
    "broadcast" |
    "read" |
    "writeWithoutResponse" |
    "write" |
    "notify" |
    "indicate" |
    "authenticatedSignedWrites" |
    "extendedProperties" |
    "notifyEncryptionRequired" |
    "indicateEncryptionRequired"

  type BluetoothAttributePermissions =
    "readable" |
    "writeable" |
    "readEncryptionRequired" |
    "writeEncryptionRequired"

  /**
   * This class represents a Bluetooth characteristic, which is a basic data element used in Bluetooth communication.
   * It contains properties that describe the characteristic's UUID, service UUID, properties, notification status, and value.
   */
  class BluetoothCharacteristic {
    private constructor()
    /**
     * The UUID of the characteristic.
     */
    readonly uuid: string
    /**
     * The UUID of the service that contains this characteristic, or null if the service is not known.
     */
    readonly serviceUUID: string | null
    /**
     * The properties of the characteristic, which indicate the operations that can be performed on it.
     */
    readonly properties: BluetoothCharacteristicProperty[]
    /**
     * A boolean value that indicates whether notifications are enabled for the characteristic.
     * If true, the peripheral will send updates to the central when the characteristic's value changes.
     * If false, notifications are disabled.
     */
    readonly isNotifying: boolean
    /**
     * The current value of the characteristic, or null if the value is not known.
     */
    readonly value: Data | null
  }

  /**
   * This class represents a Bluetooth service, which is a collection of characteristics and relationships to other services.
   * It contains properties that describe the service's UUID, peripheral ID, primary status, included services, and characteristics.
   */
  class BluetoothService {
    private constructor()
    /**
     * The UUID of the service.
     */
    readonly uuid: string
    /**
     * The identifier of the peripheral that contains this service, or null if the peripheral is not known.
     */
    readonly peripheralId: string | null
    /**
     * A boolean value that indicates whether the service is a primary service.
     * A primary service is one that is essential to the functionality of the peripheral.
     * A secondary service is one that is not essential, but may provide additional features or information.
     */
    readonly isPrimary: boolean
    /**
     * An array of included services, or null if the included services are not known.
     * Included services are services that are referenced by this service.
     * They may be primary or secondary services.
     * If the included services have not been discovered, this property will be null.
     * You can discover included services by calling the `discoverIncludedServices` method on the peripheral.
     */
    readonly includedServices: BluetoothService[] | null
    /**
     * An array of characteristics, or null if the characteristics are not known.
     * Characteristics are data elements that are used to exchange information between the central and peripheral.
     * If the characteristics have not been discovered, this property will be null.
     * You can discover characteristics by calling the `discoverCharacteristics` method on the peripheral.
     */
    readonly characteristics: BluetoothCharacteristic[] | null
  }

  /**
   * This class represents a Bluetooth peripheral, which is a device that offers services and characteristics to a central device.
   * It contains properties that describe the peripheral's name, ID, services, and capabilities, as well as methods for interacting with the peripheral.
   */
  class BluetoothPeripheral {
    private constructor()
    /**
     * The name of the peripheral, or null if the name is not known.
     */
    readonly name: string | null
    /**
     * The identifier of the peripheral. This value is unique to the device and remains constant across app launches.
     * It can be used to identify and connect to the peripheral.
     */
    readonly id: string
    /**
     * An array of services offered by the peripheral, or null if the services are not known.
     * Services are collections of characteristics and relationships to other services.
     * If the services have not been discovered, this property will be null.
     * You can discover services by calling the `discoverServices` method on the peripheral.
     */
    readonly services: BluetoothService[] | null
    /**
     * A boolean value that indicates whether the peripheral is connected to the central device.
     * If true, the peripheral is connected and can be used for communication.
     * If false, the peripheral is not connected.
     */
    readonly isConnected: boolean
    /**
     * A boolean value that indicates whether the peripheral can send write requests without a response.
     * If true, the peripheral can send write requests without waiting for a response from the central device.
     * If false, the peripheral must wait for a response before sending another write request.
     * The `onReadyToSendWriteWithoutResponse` event will be emitted when the peripheral is ready to send more write requests without a response.
     */
    readonly canSendWriteWithoutResponse: boolean
    /**
     * A boolean value that indicates whether the peripheral is authorized to use the Apple Notification Center Service (ANCS).
     * If true, the peripheral is authorized to use ANCS and can receive notifications from the central device.
     * If false, the peripheral is not authorized to use ANCS.
     * This property is only relevant for peripherals that support ANCS.
     */
    readonly ancsAuthorized: boolean

    /**
     * Event handler that is called when the peripheral is connected.
     */
    onConnected: (() => void) | null

    /**
     * Event handler that is called when the peripheral is disconnected.
     * @param error An Error object if there was an error during disconnection, or null if the disconnection was intentional.
     * @param isReconnecting A boolean value that indicates whether the peripheral is attempting to reconnect.
     * If true, the peripheral is trying to reconnect after an unexpected disconnection.
     * If false, the disconnection was intentional and no reconnection will be attempted.
     */
    onDisconnected: ((error: Error | null, isReconnecting: boolean) => void) | null

    /**
     * Event handler that is called when the peripheral fails to connect.
     */
    onConnectFailed: ((error: Error) => void) | null

    /**
     * Event handler that is called when the peripheral's name changes.
     */
    onNameChanged: ((name: string | null) => void) | null

    /**
     * Event handler that is called when the peripheral's services are updated.
     * This event is triggered after calling `discoverServices()`.
     */
    onDiscoverServices: ((error: Error | null, services: BluetoothService[] | null) => void) | null

    /**
     * Event handler that is called when the peripheral's characteristics are updated.
     * This event is triggered after calling `discoverCharacteristics()`.
     */
    onDiscoverCharacteristics: ((error: Error | null, characteristics: BluetoothCharacteristic[] | null) => void) | null

    /**
     * Event handler that is called when the peripheral's included services are updated.
     * This event is triggered after calling `discoverIncludedServices()`.
     */
    onDiscoverIncludedServices: ((error: Error | null, services: BluetoothService[] | null) => void) | null

    /**
     * Event handler that is called when the peripheral is ready to send write requests without a response.
     * This event is triggered when the `canSendWriteWithoutResponse` property changes from false to true.
     * You can use this event to send more write requests without a response.
     */
    onReadyToSendWriteWithoutResponse: (() => void) | null

    /**
     * Reads the value of the specified characteristic from the peripheral.
     * @param characteristic The characteristic to read the value from.
     * @returns A promise that resolves to the value of the characteristic as a Data object.
     * If the read operation fails, the promise will be rejected with an error.
     */
    readValue(characteristic: BluetoothCharacteristic): Promise<Data>

    /**
     * Gets the maximum length of data that can be written to the specified characteristic using the specified write type.
     * @param writeType The type of write operation to perform. It can be either "withResponse" or "withoutResponse".
     * - "withResponse": The write operation will wait for a response from the peripheral to confirm that the write was successful.
     * - "withoutResponse": The write operation will not wait for a response from the peripheral. This is faster but less reliable.
     * @returns The maximum length of data that can be written to the characteristic using the specified write type.
     * This value is determined by the peripheral's capabilities and may vary between different devices and characteristics.
     */
    maxWriteValueLength(writeType: "withResponse" | "withoutResponse"): number

    /**
     * Writes the specified value to the specified characteristic on the peripheral.
     * @param characteristic The characteristic to write the value to.
     * @param value The value to write to the characteristic, represented as a Data object.
     * @param writeType The type of write operation to perform. It can be either "withResponse" or "withoutResponse".
     * - "withResponse": The write operation will wait for a response from the peripheral to confirm that the write was successful.
     * - "withoutResponse": The write operation will not wait for a response from the peripheral. This is faster but less reliable.
     * @returns A promise that resolves when the write operation is complete.
     * If the write operation fails, the promise will be rejected with an error.
     */
    writeValue(characteristic: BluetoothCharacteristic, value: Data, writeType: "withResponse" | "withoutResponse"): Promise<void>

    /**
     * Sets a notification handler for the specified characteristic on the peripheral.
     * When the characteristic's value changes, the handler function will be called with the new value.
     * This method should only be called if the characteristic has the "notify" or "indicate" property, and should only be called once per characteristic.
     * @param characteristic The characteristic to set the notification handler for.
     * @param handler The handler function that will be called when the characteristic's value changes.
     * The handler function takes two arguments:
     * - error: An Error object if there was an error, or null if the operation was successful.
     * - value: The new value of the characteristic as a Data object, or null if there was an error.
     * @returns A promise that resolves when the notification handler is successfully set.
     * If the operation fails, the promise will be rejected with an error.
     * 
     * Note: You must call `removeNotifyHandler()` to remove the notification handler when you no longer need it.
     */
    subscribe(characteristic: BluetoothCharacteristic, handler: (error: Error | null, value: Data | null) => void): Promise<void>

    /**
     * Removes the notification handler for the specified characteristic on the peripheral.
     * @param characteristic The characteristic to remove the notification handler from.
     * This method should be called when you no longer need to receive notifications for the characteristic.
     * @returns A promise that resolves when the notification handler is successfully removed.
     * If the operation fails, the promise will be rejected with an error.
     */
    unsubscribe(characteristic: BluetoothCharacteristic): Promise<void>

    /**
     * Discovers the services of the peripheral.
     * @param serviceUUIDs An optional array of UUID strings to filter the services to discover.
     * If this parameter is not provided, all services will be discovered.
     * @returns A promise that resolves when the services have been discovered.
     * If the discovery operation fails, the promise will be rejected with an error.
     * 
     * Note: You must call this method after connecting to the peripheral.
     */
    discoverServices(serviceUUIDs?: string[]): Promise<void>

    /**
     * Discovers the included services of the specified service on the peripheral.
     * @param service The service to discover included services for.
     * @param includedServiceUUIDs An optional array of UUID strings to filter the included services to discover.
     * If this parameter is not provided, all included services will be discovered.
     * @returns A promise that resolves when the included services have been discovered.
     * If the discovery operation fails, the promise will be rejected with an error.
     * 
     * Note: You must call this method after discovering the service using `discoverServices()`.
     */
    discoverIncludedServices(service: BluetoothService, includedServiceUUIDs?: string[]): Promise<void>

    /**
     * Discovers the characteristics of the specified service on the peripheral.
     * @param service The service to discover characteristics for.
     * @param characteristicUUIDs An optional array of UUID strings to filter the characteristics to discover.
     * If this parameter is not provided, all characteristics will be discovered.
     * @returns A promise that resolves when the characteristics have been discovered.
     * If the discovery operation fails, the promise will be rejected with an error.
     * 
     * Note: You must call this method after discovering the service using `discoverServices()`.
     */
    discoverCharacteristics(service: BluetoothService, characteristicUUIDs?: string[]): Promise<void>

    /**
     * Reads the Received Signal Strength Indicator (RSSI) value for the peripheral.
     * The RSSI value indicates the signal strength of the peripheral, measured in decibels (dBm).
     * A higher RSSI value indicates a stronger signal, while a lower value indicates a weaker signal.
     * @returns A promise that resolves to the RSSI value as a number.
     * If the read operation fails, the promise will be rejected with an error.
     * 
     * Note: You must call this method after connecting to the peripheral.
     */
    readRSSI(): Promise<number>
  }

  /**
   * This type represents the advertisement data received from a Bluetooth peripheral during scanning.
   *  - `localName`: The local name of the peripheral, if available.
   *  - `txPowerLevel`: The transmit power level of the peripheral, if available.
   *  - `manufacturerData`: The manufacturer-specific data of the peripheral, if available.
   *  - `serviceData`: A record of service UUIDs and their associated data, if available.
   *  - `serviceUUIDs`: An array of service UUIDs advertised by the peripheral, if available.
   *  - `overflowServiceUUIDs`: An array of overflow service UUIDs advertised by the peripheral, if available.
   *  - `isConnectable`: A boolean value indicating whether the peripheral is connectable, if available.
   *  - `solicitedServiceUUIDs`: An array of solicited service UUIDs advertised by the peripheral, if available.
   */
  type BluetoothAdvertisementData = {
    localName?: string
    txPowerLevel?: number
    manufacturerData?: Data
    serviceData?: Record<string, Data>
    serviceUUIDs?: string[]
    overflowServiceUUIDs?: string[]
    isConnectable?: boolean
    solicitedServiceUUIDs?: string[]
  }

  /**
   * This namespace provides functions for managing Bluetooth central operations, including scanning for peripherals, connecting to peripherals, and retrieving known or connected peripherals.
   */
type BluetoothBackgroundRegistration = {
  id: string
  target: {
    serviceUUIDs: string[]
    peripheralId?: string
    localName?: string
  }
  subscriptions?: BluetoothBackgroundCharacteristic[]
}

type BluetoothBackgroundCharacteristic = {
  serviceUUID: string
  characteristicUUID: string
}

type BluetoothBackgroundTaskInfo = {
  id: string
  enabled: boolean
  revision: number
  state: "disabled" | "waiting" | "connecting" | "connected" | "blocked" | "error"
  ready: boolean
  peripheralId: string | null
  lastEventAt: number | null
  lastError: { code: string; message: string } | null
  packageFingerprint: string
}

type BluetoothBackgroundCapabilities = {
  supported: boolean
  authorization: "notDetermined" | "allowed" | "denied" | "restricted"
  restoration: "available" | "unsupported"
  accessorySetup: "notIntegrated" | "available"
  limitations: string[]
}

namespace BluetoothBackground {
  function getCapabilities(): Promise<BluetoothBackgroundCapabilities>
  function register(options: BluetoothBackgroundRegistration): Promise<BluetoothBackgroundTaskInfo>
  function list(): Promise<BluetoothBackgroundTaskInfo[]>
  function get(id: string): Promise<BluetoothBackgroundTaskInfo | null>
  function setEnabled(id: string, enabled: boolean): Promise<void>
  function unregister(id: string): Promise<void>
  function handleEvents(handler: BluetoothBackgroundHandler): void
}

type BluetoothBackgroundEvent = {
  id: string
  taskId: string
  revision: number
  generation: number
  sessionEpoch: string           // 原生 UUID，跨进程与重连区分会话
  sequence: number
  timestamp: number              // Unix 毫秒；只用于观测，期限使用原生单调时钟
  type: "restored" | "connected" | "ready" | "disconnected" |
        "valueUpdated" | "stateChanged" | "gap" | "error"
  peripheralId: string | null
  characteristic?: BluetoothBackgroundCharacteristic
  value?: Data
  error?: { code: string; message: string }
}

type BluetoothBackgroundHandler = (
  event: BluetoothBackgroundEvent,
  context: BluetoothBackgroundContext
) => void | Promise<void>

type BluetoothBackgroundSessionState = {
  connected: boolean
  ready: boolean
  generation: number
  sessionEpoch: string
  lastSequence: number
  peripheralId: string | null
}

type BluetoothBackgroundContext = {
  session: {
    getState(): Promise<BluetoothBackgroundSessionState>
    readValue(characteristic: BluetoothBackgroundCharacteristic,
              options?: { timeoutMs?: number }): Promise<Data>
    writeValue(characteristic: BluetoothBackgroundCharacteristic, data: Data,
               writeType: "withResponse" | "withoutResponse",
               options?: { timeoutMs?: number }): Promise<void>
    maxWriteValueLength(writeType: "withResponse" | "withoutResponse"): Promise<number>
    receiveValue(options: {
      characteristic: BluetoothBackgroundCharacteristic
      afterSequence: number
      timeoutMs?: number
    }): Promise<BluetoothBackgroundEvent>
  }
  checkpoint: {
    read(): Promise<unknown>
    write(value: unknown): Promise<void>
  }
}


  namespace BluetoothCentralManager {

    /**
     * A promise that resolves to a boolean indicating whether the BluetoothCentralManager is scanning for peripherals.
     */
    const isScanning: Promise<boolean>

    /**
     * Starts scanning for Bluetooth peripherals that are advertising the specified services.
     * This method will continuously scan for peripherals until `stopScan()` is called.
     * @param onDiscoverPeripheral A callback function that is called when a peripheral is discovered during scanning.
     * The function receives three arguments:
     * - `peripheral`: The discovered BluetoothPeripheral object.
     * - `advertisementData`: The advertisement data received from the peripheral, represented as a BluetoothAdvertisementData object.
     * - `rssi`: The Received Signal Strength Indicator (RSSI) value of the peripheral, indicating its signal strength.
     * @param options Optional parameters for scanning, including:
     * - services: An array of UUID strings representing the services to filter peripherals by.
     * If this parameter is not provided, all advertising peripherals will be discovered.
     * - allowDuplicates: A boolean value that specifies whether the scan should run without duplicate filtering. If true, the central disables filtering and generates a discovery event each time it receives an advertising packet from the peripheral. If false (the default), the central coalesces multiple discoveries of the same peripheral into a single discovery event.
     * - solicitedServiceUUIDs: An array of UUID strings representing the services that are solicited by the central. Specifying this scan option causes the central manager to also scan for peripherals soliciting any of the services contained in the array.
     * @returns A promise that resolves when scanning has started.
     * If the scanning operation fails, the promise will be rejected with an error.
     * 
     * Note: You must call `stopScan()` to stop scanning when you no longer need to discover peripherals.
     */
    function startScan(
      onDiscoverPeripheral: (
        peripheral: BluetoothPeripheral,
        advertisementData: BluetoothAdvertisementData,
        rssi: number
      ) => void,
      options?: {
        services?: string[]
        allowDuplicates?: boolean
        solicitedServiceUUIDs?: string[]
      }
    ): Promise<void>

    /**
     * Stops scanning for Bluetooth peripherals.
     * @returns A promise that resolves when scanning has stopped.
     */
    function stopScan(): Promise<void>

    /**
     * Retrieves a list of known Bluetooth peripherals by their identifiers.
     * These peripherals may or may not be currently connected.
     * @param ids An array of peripheral identifiers (UUID strings) to retrieve.
     * @returns A promise that resolves to an array of BluetoothPeripheral objects representing the retrieved peripherals.
     * If a peripheral with a specified identifier is not found, it will not be included in the returned array.
     */
    function retrievePeripherals(ids: string[]): Promise<BluetoothPeripheral[]>

    /**
     * Retrieves a list of currently connected Bluetooth peripherals that offer the specified services.
     * The list of connected peripherals can include those that other apps have connected. You need to connect these peripherals locally using the `connect` method before using them.
     * @param serviceUUIDs An array of service UUID strings to filter the connected peripherals by.
     * Only peripherals that are currently connected and offer at least one of the specified services will be returned.
     * @returns A promise that resolves to an array of BluetoothPeripheral objects representing the connected peripherals that match the specified service UUIDs.
     * If no connected peripherals match the specified service UUIDs, the returned array will be empty.
     */
    function retrieveConnectedPeripherals(serviceUUIDs: string[]): Promise<BluetoothPeripheral[]>

    /**
     * Connects to the specified Bluetooth peripheral.
     * @param peripheral The BluetoothPeripheral object representing the peripheral to connect to.
     * @param options Optional parameters for the connection, including:
     * - startDelay: The delay in seconds before attempting to connect to the peripheral. Default is 0.
     * - enableTransportBridging: A boolean value that specifies whether to enable transport bridging for the connection. Default is false.
     * - requiresANCS: A boolean value that specifies whether the peripheral requires the Apple Notification Center Service (ANCS) for the connection. Default is false.
     * - enableAutoReconnect: A boolean value that specifies whether to enable automatic reconnection to the peripheral if the connection is lost. Default is false.
     * - notifyOnConnection: A boolean value that specifies whether to notify the app when the connection is established. Default is false.
     * - notifyOnNotification: A boolean value that specifies whether to notify the app when a notification is received from the peripheral. Default is false.
     * - notifyOnDisconnection: A boolean value that specifies whether to notify the app when the connection is lost. Default is false.
     * @returns A promise that resolves when the connection is successfully established.
     * If the connection operation fails, the promise will be rejected with an error.
     */
    function connect(peripheral: BluetoothPeripheral, options?: {
      startDelay?: number
      enableTransportBridging?: boolean
      requiresANCS?: boolean
      enableAutoReconnect?: boolean
      notifyOnConnection?: boolean
      notifyOnNotification?: boolean
      notifyOnDisconnection?: boolean
    }): Promise<void>

    /**
     * Disconnects from the specified Bluetooth peripheral.
     * This method is nonblocking, and any BluetoothPeripheral class commands that are still pending to peripheral may not complete. Because other apps may still have a connection to the peripheral, canceling a local connection doesn’t guarantee that the underlying physical link is immediately disconnected. From the app’s perspective, however, the peripheral is effectively disconnected, and the `onDisconnect` callback of the peripheral will be called, if it is set.
     * @param peripheral The BluetoothPeripheral object representing the peripheral to disconnect from.
     */
    function disconnect(peripheral: BluetoothPeripheral): Promise<void>
  }

  /**
   * This enum represents the possible response codes for Bluetooth Attribute Protocol (ATT) operations.
   * Each code indicates the result of an ATT operation, such as reading or writing a characteristic.
   */
  enum BluetoothATTResponseCode {
    success = 0,
    invalidHandle = 1,
    readNotPermitted = 2,
    writeNotPermitted = 3,
    invalidPdu = 4,
    insufficientAuthentication = 5,
    requestNotSupported = 6,
    invalidOffset = 7,
    insufficientAuthorization = 8,
    prepareQueueFull = 9,
    attributeNotFound = 10,
    attributeNotLong = 11,
    insufficientEncryptionKeySize = 12,
    invalidAttributeValueLength = 13,
    unlikelyError = 14,
    insufficientEncryption = 15,
    unsupportedGroupType = 16,
    insufficientResources = 17,
  }

  type BluetoothServiceInfo = {
    uuid: string
    isPrimary: boolean
    characteristics?: BluetoothCharacteristicInfo[]
    peripheralId?: string | null
    includedServices?: BluetoothServiceInfo[] | null
  }

  type BluetoothCharacteristicInfo = {
    uuid: string
    properties: BluetoothCharacteristicProperty[]
    permissions: BluetoothAttributePermissions[]
    value?: Data | null
    serviceUUID?: string | null
    isNotifying: boolean
  }

  namespace BluetoothPeripheralManager {

    /**
     * For apps that opt-in to state preservation and restoration, this is the first method invoked when Scripting app is relaunched into the background to complete some Bluetooth-related task. Use this method to synchronize your script's state with the state of the Bluetooth system.
     */
    var onRestoreState: ((state: {
      services: BluetoothServiceInfo[]
      advertisementData: BluetoothAdvertisementData
    }) => void) | null

    /**
     * When a call to the `updateValue` method fails because the underlying queue used to transmit the updated characteristic value is full, Bluetooth System calls this callback when more space in the transmit queue becomes available. You can then implement this callback to resend the value.
     */
    var onReadyToUpdateSubscribers: (() => void) | null

    /**
     * When a remote central wants to read the value of a characteristic, Bluetooth System calls this callback. Implement this callback to provide the requested value. If you do not implement this callback, the read request fails and the central receives a response with the `readNotPermitted` error code.
     * @param characteristicId The UUID string of the characteristic whose value is being read.
     * @param offset The offset within the characteristic value where the read is to begin.
     * @param central An object representing the central that is requesting the read operation. It contains the following properties:
     * - `id`: The identifier of the central.
     * - `maximumUpdateValueLength`: The maximum length of data that the central can receive in a single update.
     * @returns A promise that resolves to an object containing the result of the read operation and the value of the characteristic, if applicable.
     * The object has the following properties:
     * - `result`: A BluetoothATTResponseCode indicating the result of the read operation.
     * - `value`: A Data object containing the value of the characteristic, or null if the read operation failed.
     */
    var onReadCharacteristicValue: (
      characteristicId: string,
      offset: number,
      central: {
        id: string
        maximumUpdateValueLength: number
      }
    ) => Promise<{
      result: BluetoothATTResponseCode
      value?: Data | null
    }> | null

    /**
     * When a remote central wants to write a value to a characteristic, Bluetooth System calls this callback. Implement this callback to process the write request. If you do not implement this callback, the write request fails and the central receives a response with the `writeNotPermitted` error code.
     * @param characteristicId The UUID string of the characteristic whose value is being written.
     * @param offset The offset within the characteristic value where the write is to begin.
     * @param value A Data object containing the value to be written to the characteristic.
     * @param central An object representing the central that is requesting the write operation. It contains the following properties:
     * - `id`: The identifier of the central.
     * - `maximumUpdateValueLength`: The maximum length of data that the central can receive in a single update.
     * @returns A promise that resolves to a BluetoothATTResponseCode indicating the result of the write operation.
     */
    var onWriteCharacteristicValue: ((
      characteristicId: string,
      offset: number,
      value: Data, central: {
        id: string
        maximumUpdateValueLength: number
      }
    ) => Promise<BluetoothATTResponseCode>) | null

    /**
     * When a remote central subscribes to a characteristic, Bluetooth System calls this callback. Implement this callback to start sending updates to the central when the characteristic value changes. If you do not implement this callback, the subscribe request fails and the central does not receive notifications or indications for the characteristic.
     * @param characteristicId The UUID string of the characteristic that the central is subscribing to.
     * @param central An object representing the central that is requesting the subscription. It contains the following properties:
     * - `id`: The identifier of the central.
     * - `maximumUpdateValueLength`: The maximum length of data that the central can receive in a single update.
     */
    var onSubscribe: ((
      characteristicId: string,
      central: {
        id: string
        maximumUpdateValueLength: number
      }
    ) => void) | null

    /**
     * When a remote central unsubscribes from a characteristic, Bluetooth System calls this callback. Implement this callback to stop sending updates to the central for the characteristic. If you do not implement this callback, the unsubscribe request fails and the central continues to receive notifications or indications for the characteristic.
     * @param characteristicId The UUID string of the characteristic that the central is unsubscribing from.
     * @param central An object representing the central that is requesting the unsubscription. It contains the following properties:
     * - `id`: The identifier of the central.
     * - `maximumUpdateValueLength`: The maximum length of data that the central can receive in a single update.
     */
    var onUnsubscribe: ((
      characteristicId: string,
      central: {
        id: string
        maximumUpdateValueLength: number
      }
    ) => void) | null

    /**
     * A promise that resolves to a boolean indicating whether the BluetoothPeripheralManager is currently advertising.
     */
    const isAdvertising: Promise<boolean>

    /**
     * Add a service to the peripheral manager.
     * @param service A service object that defines the service to be added to the peripheral manager. The service object should include the following properties:
     * - `uuid`: A string representing the UUID of the service.
     * - `characteristics`: An array of characteristic objects that define the characteristics of the service. Each characteristic object should include the following properties:
     *   - `uuid`: A string representing the UUID of the characteristic.
     *   - `properties`: An array of BluetoothCharacteristicProperty values that define the properties of the characteristic.
     *   - `permissions`: An array of BluetoothAttributePermissions values that define the permissions of the characteristic.
     *   - `value` (optional): A Data object representing the initial value of the characteristic, or null if the characteristic has no initial value.
     * - `includedServices` (optional): An array of service objects that define the included services of the service. Each included service object should have the same structure as the main service object.
     * @returns A promise that resolves when the service has been successfully added to the peripheral manager.
     * @throws An error if the service could not be added, for example, if a service with the same UUID already exists.
     */
    function addService(service: {
      uuid: string
      characteristics: {
        uuid: string
        properties: BluetoothCharacteristicProperty[]
        permissions: BluetoothAttributePermissions[]
        value?: Data | null
      }[]
      includedServices?: {
        uuid: string
        characteristics: {
          uuid: string
          properties: BluetoothCharacteristicProperty[]
          permissions: BluetoothAttributePermissions[]
          value?: Data | null
        }[]
      }[]
    }): Promise<void>

    /**
     * Remove the specified service from the peripheral manager.
     * Because apps on the local peripheral device share the GATT database, more than one instance of a service may exist in the database. As a result, this method removes only the instance of the service that Scripting app added to the database (using the `addService` method). If any other services contains this service, you must first remove them.
     * @param serviceUUID The UUID string of the service to be removed from the peripheral manager.
     * @returns A promise that resolves when this method call is complete. If the service with the specified UUID is not found, the promise will still resolve successfully.
     */
    function removeService(serviceUUID: string): Promise<void>

    /**
     * Removes all services from the peripheral manager.
     * Because apps on the local peripheral device share the GATT database, more than one instance of a service may exist in the database. As a result, this method removes only the instances of services that Scripting app added to the database (using the `addService` method). If any other services exist, you must first remove them.
     * @returns A promise that resolves when this method call is complete. If no services were found, the promise will still resolve successfully.
     */
    function removeAllServices(): Promise<void>

    /**
     * Starts advertising the specified advertisement data.
     * After calling this method, the peripheral manager begins broadcasting the advertisement data to nearby central devices. The advertisement continues until you call the `stopAdvertising` method or the peripheral manager is stopped.
     * @param advertisementData An object containing the advertisement data to be broadcast by the peripheral manager. The object can include the following optional properties:
     * - `localName`: A string representing the local name of the peripheral. This name will be advertised to nearby central devices.
     * - `serviceUUIDs`: An array of UUID strings representing the services that the peripheral offers. These UUIDs will be advertised to nearby central devices.
     * @returns A promise that resolves when advertising has started successfully. If advertising could not be started, the promise will be rejected with an error.
     */
    function startAdvertising(advertisementData: {
      localName?: string
      serviceUUIDs?: string[]
    }): Promise<void>

    /**
     * Stops advertising the peripheral manager.
     * After calling this method, the peripheral manager stops broadcasting its advertisement data to nearby central devices.
     * @returns A promise that resolves when advertising has stopped successfully.
     */
    function stopAdvertising(): Promise<void>

    /**
     * Get a list of centrals that are currently subscribed to the specified characteristic.
     * When a central subscribes to a characteristic, it indicates that it wants to receive notifications or indications whenever the value of that characteristic changes. You can use this method to retrieve a list of such centrals.
     * @param characteristicId The UUID string of the characteristic for which to retrieve the list of subscribed centrals.
     * @returns A promise that resolves to an array of objects, each representing a central that is subscribed to the specified characteristic. Each object contains the following properties:
     * - `id`: A string representing the identifier of the subscribed central.
     * - `maximumUpdateValueLength`: A number representing the maximum length of data that the central can receive in a single update.
     * If no centrals are subscribed to the specified characteristic, the returned array will be empty.
     */
    function getSubscribers(characteristicId: string): Promise<{
      id: string
      maximumUpdateValueLength: number
    }[]>

    /**
     * Updates the value of the specified characteristic and notifies subscribed centrals of the change.
     * You use this method to send updates of a characteristic’s value—through a notification or indication—to selected centrals that have subscribed to that characteristic’s value. If the method returns false because the underlying transmit queue is full, the peripheral manager calls the `onReadyToUpdateSubscribers` method when more space in the transmit queue becomes available. After you receive this callback, you may resend the update.
If the length of the value parameter exceeds the length of the `maximumUpdateValueLength` property of a subscribed central, the value parameter truncates accordingly.
     * @param characteristicId The UUID string of the characteristic to be updated.
     * @param value A Data object representing the new value to be set for the characteristic.
     * @param options Optional parameters for the update, including:
     * - `centrals`: An array of central identifiers (UUID strings) to which the update should be sent. If this parameter is not provided, the update will be sent to all subscribed centrals.
     * @returns A promise that resolves to a boolean value, this value is true if the update is successfully sent to the subscribed central or centrals. false if the update isn’t successfully sent because the underlying transmit queue is full. If the update could not be initiated (for example, if the characteristic is not found), the promise will be rejected with an error.
     */
    function updateValue(
      characteristicId: string,
      value: Data,
      options?: {
        centrals?: string[]
      }
    ): Promise<boolean>

    /**
     * Sets the desired connection latency for a connected central.
     * The latency of a peripheral-central connection controls how frequently the peripheral and the peripheral’s connected central can exchange messages. By setting a desired connection latency, you manage the relationship between the frequency of the data exchange and the resulting battery performance of the peripheral device. When you call this method to set the connection latency, note that connection latency changes aren’t guaranteed. As a result, the latency may vary. If you don’t explicitly set a latency, the central device uses the connection latency it chose when establishing the connection. Typically, you don’t need to change the connection latency.
     * @param centralId The identifier of the connected central for which to set the desired connection latency.
     * @param latency The desired connection latency. It can be one of the following values:
     * - "low": Requests a low connection latency, which results in more frequent data exchanges.
     * - "medium": Requests a medium connection latency, which balances responsiveness and power consumption.
     * - "high": Requests a high connection latency, which reduces the frequency of data exchanges.
     * @returns A promise that resolves when the desired connection latency has been set successfully. If the operation fails (for example, if the central is not found), the promise will be rejected with an error.
     */
    function setDesiredConnectionLatency(
      centralId: string,
      latency: "low" | "medium" | "high"
    ): Promise<void>
  }

  /**
   * Controls background keep-alive behavior for the Scripting App.
   * 
   * Available in the main Scripting App: `Script.env === "index"`, `"home_screen"`, or `"camera_control"`.
   *
   * Request `keepAlive()` while foregrounded, before starting background work.
   * Release it with `stopKeepAlive()` when the work finishes.
   *
   * Multiple scripts can request keep-alive simultaneously. Repeated successful calls to `keepAlive()`
   * from one script are idempotent. `stopKeepAlive()` releases that script's request.
   * The shared engine stops when all owners release their requests.
   *
   * Note: Even if keep-alive is enabled, the system may still terminate the Scripting App
   * under certain conditions, such as when its memory usage is too high.
   *
   * ⚠️ Caution:
   * The Scripting App does not enable keep-alive automatically. Using this feature
   * may increase device power consumption, so please use it with care.
   */
  namespace BackgroundKeeper {
    interface State {
      /** App-wide audio state; this is not a network-session health check. */
      status: "idle" | "active" | "interrupted" | "inactive"
      isActive: boolean
      /** Whether this script owns a successful keep-alive request. Repeated calls are idempotent. */
      requested: boolean
      /** Fixed diagnostic reason for the last audio failure; null after success or final release. */
      lastFailure: string | null
    }
    function getState(): Promise<State>
    /**
     * Reports whether the shared audio engine and player are actually running without an interruption.
     */
    const isActive: Promise<boolean>
    /**
     * Starts the keep-alive process.
     * @returns A promise that resolves to a boolean value that indicates whether the keep-alive process was successfully started. Repeated successful calls from one script are idempotent. Audio failure resolves to false; access errors reject.
     */
    function keepAlive(): Promise<boolean>
    /**
     * Stops the keep-alive process.
     * It does not indicate whether the keep-alive process was successfully stopped, because other scripts may have requested keep-alive, when all requests have been removed, the keep-alive process will be stopped.
     * @returns A promise that resolves when the function call completes. 
     */
    function stopKeepAlive(): Promise<void>
  }

  /**
   * A progress object for a download or upload task.
   *  - `fractionCompleted`: A number between 0 and 1 representing the fraction of the task that has been completed.
   *  - `totalUnitCount`: The total number of units in the task.
   *  - `completedUnitCount`: The number of units that have been completed.
   *  - `isFinished`: A boolean indicating whether the task is finished.
   *  - `estimatedTimeRemaining`: An optional number representing the estimated time remaining in seconds.
   */
  interface URLSessionProgress {
    fractionCompleted: number
    totalUnitCount: number
    completedUnitCount: number
    isFinished: boolean
    estimatedTimeRemaining: number | null
  }

  /**
   * A string that represents the state of a URL session task.
   */
  type URLSessionTaskState = "running" | "suspended" | "canceling" | "completed" | "unknown"

  /**
   * A URL session download task.
   */
  class URLSessionDownloadTask {
    private constructor()
    /**
     * The identifier of the download task.
     */
    readonly id: string
    /**
     * The state of the download task.
     */
    readonly state: URLSessionTaskState
    /**
     * The progress of the download task.
     */
    readonly progress: URLSessionProgress
    /**
     * The priority of the download task. You can set this value to a number between 0 and 1 to control the priority of the download task. Defaults to 0.5.
     */
    priority: number
    /**
     * The earliest begin date of the download task. You can set this value to a Date object to specify the earliest begin date of the download task.
     */
    earliestBeginDate?: Date | null
    /**
     * A best-guess upper bound on the number of bytes the client expects to send.
     */
    countOfBytesClientExpectsToSend: number
    /**
     * A best-guess upper bound on the number of bytes the client expects to receive.
     */
    countOfBytesClientExpectsToReceive: number

    /**
     * The callback function that is called when the progress of the download task changes.
     * The `details` parameter is an object that contains the progress details, including the progress, bytes written, total bytes written, and total bytes expected to write.
     */
    onProgress?: ((details: {
      progress: number
      bytesWritten: number
      totalBytesWritten: number
      totalBytesExpectedToWrite: number
    }) => void) | null

    /**
     * The callback function that is called when the download task is finished downloading.
     * If the download is successful, the `error` parameter is null and the `details` parameter contains the temporary file path and the destination file path.
     * If the download fails, the `error` parameter contains the error information and the `details` parameter contains the temporary file path but the destination file path may be null.
     * You should check the `error` parameter to determine whether the download is successful or not.
     */
    onFinishDownload?: ((error: Error | null, details: {
      temporary: string
      destination: string | null
    }) => void) | null

    /**
     * The callback function that is called when the download task is completed.
     * If the download is successful, the `error` parameter is null and the `resumeData` parameter is null.
     * If the download fails, the `error` parameter contains the error information and you can check the `resumeData` parameter to determine whether the download can be resumed or not.
     */
    onComplete?: ((error: Error | null, resumeData: Data | null) => void) | null

    /**
     * Suspends the download task. A task, while suspended, produces no network traffic and isn’t subject to timeouts. Call `resume()` to resume data transfer.
     */
    suspend(): void
    /**
     * Resumes the download task.
     * Newly-initialized tasks begin in a suspended state, so you need to call this method to start the task.
     */
    resume(): void

    /**
     * Cancels the download task.
     * This method returns immediately, marking the task as being canceled. Once a task is marked as being canceled, the `onComplete` callback is called with an error.
     * This method may be called on a task that is suspended.
     */
    cancel(): void

    /**
     * Cancels the download task and produces resume data.
     * This method returns a promise that resolves to the resume data, which you can use to resume the download task later. If the download is resumable the returned promise resolves the resume data, otherwise it resolves null.
     * 
     * You can call `BackgroundURLSession.resumeDownload()` with the resume data to resume the download task.
     */
    cancelByProducingResumeData(): Promise<Data | null>
  }

  /**
   * A URL session upload task.
   */
  class URLSessionUploadTask {
    private constructor()
    /**
     * The identifier of the upload task.
     */
    readonly id: string
    /**
     * The state of the upload task.
     */
    readonly state: URLSessionTaskState
    /**
     * The progress of the upload task.
     */
    readonly progress: URLSessionProgress
    /**
     * The priority of the upload task.
     * You can set this value to a number between 0 and 1 to control the priority of the upload task. Defaults to 0.5.
     */
    priority: number
    /**
     * The earliest begin date of the upload task.
     * You can set this value to a Date object to specify the earliest begin date of the upload task.
     */
    earliestBeginDate?: Date | null
    /**
     * A best-guess upper bound on the number of bytes the client expects to send.
     */
    countOfBytesClientExpectsToSend: number
    /**
     * A best-guess upper bound on the number of bytes the client expects to receive.
     */
    countOfBytesClientExpectsToReceive: number

    /**
     * The callback function that is called when response data is received.
     */
    onReceiveData?: ((data: Data) => void) | null
    /**
     * The callback function that is called when the upload task is finished uploading.
     * If the upload is successful, the `error` parameter is null and the `resumeData` parameter is null.
     * If the upload fails, the `error` parameter contains the error information and you can check the `resumeData` parameter to determine whether the upload can be resumed or not.
     */
    onComplete?: ((error: Error | null, resumeData: Data | null) => void) | null

    /**
     * Suspends the upload task. A task, while suspended, produces no network traffic and isn’t subject to timeouts. Call `resume()` to resume data transfer.
     */
    suspend(): void
    /**
     * Resumes the upload task.
     * Newly-initialized tasks begin in a suspended state, so you need to call this method to start the task.
     */
    resume(): void
    /**
     * Cancels the upload task.
     * This method returns immediately, marking the task as being canceled. Once a task is marked as being canceled, the `onComplete` callback is called with an error.
     * This method may be called on a task that is suspended.
     */
    cancel(): void
    /**
     * Cancels the upload task and produces resume data.
     * This depends on the server to support resumable uploads.
     */
    cancelByProducingResumeData(): Promise<Data | null>
  }

  /**
   * The background URL session manager.
   */
  namespace BackgroundURLSession {

    /**
     * Starts a download task.
     * @param options The options for the download task.
     * @param options.url The URL of the file to download.
     * @param options.destination The path to save the downloaded file to.
     * @param options.headers The headers to use for the download request.
     * @param options.notifyOnFinished The local notification to show when the download is finished.
     * @param options.notifyOnFinished.success The title of the success notification.
     * @param options.notifyOnFinished.failure The title of the failure notification.
     * @returns A URLSessionDownloadTask object.
     */
    function startDownload(options: {
      url: string
      destination: string
      headers?: Record<string, string>
      notifyOnFinished?: {
        success: string
        failure: string
      }
    }): URLSessionDownloadTask

    /**
     * Resumes a download task.
     * @param options The options for the download task.
     * @param options.resumeData The resume data for the download task.
     * @param options.destination The path to save the downloaded file to.
     * @param options.notifyOnFinished The local notification to show when the download is finished.
     * @param options.notifyOnFinished.success The title of the success notification.
     * @param options.notifyOnFinished.failure The title of the failure notification.
     * @returns A new URLSessionDownloadTask object.
     */
    function resumeDownload(options: {
      resumeData: Data
      destination: string
      notifyOnFinished?: {
        success: string
        failure: string
      }
    }): URLSessionDownloadTask

    /**
     * Gets the download tasks.
     * When your script start a background download task, your script may be terminated before the download task is finished. When your script restart, you can get the download tasks and add callback to them.
     * @returns A promise that resolves to an array of URLSessionDownloadTask objects.
     */
    function getDownloadTasks(): Promise<URLSessionDownloadTask[]>

    /**
     * Starts an upload task.
     * @param options The options for the upload task.
     * @param options.filePath The path of the file to upload.
     * @param options.toURL The URL to upload the file to.
     * @param options.method The HTTP method to use for the upload request. Defaults to "POST".
     * @param options.headers The headers to use for the upload request.
     * @param options.notifyOnFinished Whether to send a local notification when the upload is finished.
     * @param options.notifyOnFinished.success The title of the success notification.
     * @param options.notifyOnFinished.failure The title of the failure notification.
     * @returns A URLSessionUploadTask object.
     */
    function startUpload(options: {
      filePath: string
      toURL: string
      method?: string
      headers?: Record<string, string>
      notifyOnFinished?: {
        success: string
        failure: string
      }
    }): URLSessionUploadTask

    /**
     * Resumes an upload task.
     * @param options The options for the upload task.
     * @param options.resumeData The resume data for the upload task.
     * @param options.notifyOnFinished Whether to send a local notification when the upload is finished.
     * @param options.notifyOnFinished.success The title of the success notification.
     * @param options.notifyOnFinished.failure The title of the failure notification.
     * @returns A new URLSessionUploadTask object.
     */
    function resumeUpload(options: {
      resumeData: Data
      notifyOnFinished?: {
        success: string
        failure: string
      }
    }): URLSessionUploadTask

    /**
     * Gets the upload tasks.
     * When your script start a background upload task, your script may be terminated before the upload task is finished. When your script restart, you can get the upload tasks and add callback to them.
     * @returns A promise that resolves to an array of URLSessionUploadTask objects.
     */
    function getUploadTasks(): Promise<URLSessionUploadTask[]>
  }

  class FileEntity {
    private constructor()
    /**
     * The path of the file
     */
    readonly path: string

    /**
     * Seeks to the specified offset in the file.
     * @param offset The offset to seek to
     * @returns Whether the seek was successful
     */
    seek(offset: number): boolean

    /**
     * Reads the specified number of bytes from the file, starting from the current position.
     * @param size The number of bytes to read
     * @returns A Data object containing the read bytes
     * @throws An error if the file cannot be read
     */
    read(size: number): Data

    /**
     * Writes the specified data to the file, starting from the current position.
     * @param data The data to write
     * @throws An error if the file cannot be written
     */
    write(data: Data): void

    /**
     * Closes the file.
     */
    close(): void

    /**
     * Opens a file for reading.
     * @param path The path of the file
     * @returns A FileEntity object
     * @throws An error if the file cannot be opened
     */
    static openForReading(path: string): FileEntity

    /**
     * Opens a file for writing.
     * @param path The path of the file
     * @returns A FileEntity object
     * @throws An error if the file cannot be opened
     */
    static openNewForWriting(path: string): FileEntity

    /**
     * Opens a file for reading and writing.
     * @param path The path of the file
     * @returns A FileEntity object
     * @throws An error if the file cannot be opened
     */
    static openForWritingAndReading(path: string): FileEntity

    /**
     * Opens a file for the specified mode.
     * @param path The path of the file
     * @param mode The mode of the file, e.g. "r", "w", "a", "r+", "w+", "a+"
     * @returns A FileEntity object
     * @throws An error if the file cannot be opened
     */
    static openForMode(path: string, mode: string): FileEntity
  }

  /**
   * The HTTP response body.
   */
  class HttpResponseBody {
    private constructor()
    /**
     * Creates a text response body.
     * @param text The text content of the response body.
     */
    static text(text: string): HttpResponseBody
    /**
     * Creates a data response body.
     * @param data The data content of the response body.
     */
    static data(data: Data): HttpResponseBody
    /**
     * Creates an HTML response body.
     * @param html The HTML content of the response body.
     */
    static html(html: string): HttpResponseBody
    /**
     * Creates an HTML response body.
     * @param html The HTML body content of the response body.
     */
    static htmlBody(html: string): HttpResponseBody
  }

  /**
   * The HTTP response.
   */
  class HttpResponse {
    private constructor()
    /**
     * The status code of the response.
     */
    readonly statusCode: number
    /**
     * The reason phrase of the response.
     */
    readonly reasonPhrase: string

    /**
     * The headers of the response.
     */
    headers(): Record<string, string>

    /**
     * Creates an HTTP response with ok status code.
     * @param body The body of the response.
     * @returns A new HTTP response.
     */
    static ok(body: HttpResponseBody): HttpResponse
    static created(): HttpResponse
    static accepted(): HttpResponse
    /**
     * Creates a permanent redirect response.
     * @param url The URL to redirect to.
     */
    static movedPermanently(url: string): HttpResponse
    /**
     * Creates a temporary redirect response.
     * @param url The URL to redirect to.
     */
    static movedTemporarily(url: string): HttpResponse
    /**
     * Creates a bad request response.
     * @param body The body of the response.
     */
    static badRequest(body?: HttpResponseBody | null): HttpResponse
    static tooManyRequests(): HttpResponse
    static unauthorized(): HttpResponse
    static forbidden(): HttpResponse
    static notFound(): HttpResponse
    static notAcceptable(): HttpResponse
    static internalServerError(): HttpResponse

    /**
     * Creates a raw HTTP response.
     * @param statusCode The status code of the response.
     * @param phrase The reason phrase of the response.
     * @param options The options for the response.
     * @param options.headers The headers of the response.
     * @param options.body The body of the response, can be a Data object or a FileEntity object.
     */
    static raw(statusCode: number, phrase: string, options?: {
      headers?: Record<string, string>
      body?: Data | FileEntity
    } | null): HttpResponse
  }

  /**
   * The HTTP request.
   */
  class HttpRequest {
    private constructor()
    /**
     * The path of the request, excluding the query string.
     */
    readonly path: string
    /**
     * The raw request-target from the request line, including the query string
     * if present. Unlike `path`, which is stripped of the query, `target`
     * preserves the original target exactly as the client sent it
     * (e.g. `"/search?keyword=apple&page=2"`).
     */
    readonly target: string
    /**
     * The method of the request.
     */
    readonly method: string
    /**
     * The headers of the request.
     */
    readonly headers: Record<string, string>
    /**
     * The body of the request.
     */
    readonly body: Data
    /**
     * The address of the request.
     */
    readonly address: string | null
    /**
     * The parameters of the request.
     */
    readonly params: Record<string, string>
    /**
     * The query parameters of the request.
     */
    readonly queryParams: Array<{ key: string; value: string }>

    /**
     * Checks if the request has a token for the specified header name.
     * @param headerName The header name.
     * @param token The token.
     * @returns True if the request has a token for the specified header name, false otherwise.
     */
    hasTokenForHeader(headerName: string, token: string): boolean

    /**
     * Parses the URL-encoded form data of the request.
     * @returns An array of key-value pairs.
     */
    parseUrlencodedForm(): Array<{ key: string; value: string }>

    /**
     * Parses the multi-part form data of the request.
     * @returns An array of multi-part form data.
     */
    parseMultiPartFormData(): Array<{
      name: string | null
      filename: string | null
      headers: Record<string, string>
      data: Data
    }>
  }

  /**
   * The WebSocket session.
   */
  class WebSocketSession {
    private constructor()
    /**
     * Writes text to the session.
     * @param text The text to write.
     */
    writeText(text: string): void
    /**
     * Writes binary data to the session.
     * @param data The data to write.
     */
    writeData(data: Data): void
    /**
     * Closes the session.
     */
    close(): void
  }

  /**
   * The HTTP server state.
   */
  type HttpServerState = "starting" | "running" | "stopping" | "stopped"

  /**
   * The HTTP server.
   */
  class HttpServer {
    constructor()
    /**
     * The state of the HTTP server.
     */
    readonly state: HttpServerState
    /**
     * The port of the HTTP server. If the server is not running, this is null.
     */
    readonly port: number | null
    /**
     * True if the server is listening on IPv4, false otherwise.
     */
    readonly isIPv4: boolean

    /**
     * String representation of the IPv4 address to receive requests from. It’s only used when the server is started with `forceIPv4` option set to true. Otherwise, `listenAddressIPv6` will be used.
     */
    listenAddressIPv4: string | null
    /**
     * String representation of the IPv6 address to receive requests from. It’s only used when the server is started with `forceIPv6` option set to true. Otherwise, `listenAddressIPv4` will be used.
     */
    listenAddressIPv6: string | null

    /**
     * Registers a synchronous handler for the specified path. The handler
     * runs on the JavaScript main thread and must return an `HttpResponse`
     * immediately.
     *
     * @deprecated Prefer `registerAsyncHandler`, which lets the handler
     * await async work (network calls, async file IO, SQLite queries,
     * etc.) before sending the response. The sync entry point is kept
     * only for legacy scripts and may be removed in a future major
     * release.
     *
     * @param path The path to register the handler for.
     * @param handler The handler function. Takes a request and returns a response.
     */
    registerHandler(path: string, handler: (request: HttpRequest) => HttpResponse): void

    /**
     * Registers an async handler for the specified path. The handler may
     * return a `Promise<HttpResponse>` and the server will wait for it to
     * resolve before sending the reply. If the promise rejects, the server
     * returns a 500 with the error message as the body.
     * @param path The path to register the handler for.
     * @param handler The async handler function. Takes a request and returns a promise of a response.
     * @example
     * ```ts
     * server.registerAsyncHandler("/slow", async req => {
     *   await new Promise(r => setTimeout(r, 200))
     *   return HttpResponse.ok(HttpResponseBody.text("slow ok"))
     * })
     * ```
     */
    registerAsyncHandler(path: string, handler: (request: HttpRequest) => Promise<HttpResponse>): void

    /**
     * Register a static file for the specified path.
     * @param path 
     * @param filePath 
     * @example
     * ```ts
     * server.registerFile("/readme", Path.join(Script.directory, "README.md"))
     * ```
     */
    registerFile(path: string, filePath: string): void

    /**
     * Register the files of the specified directory for the specified path.
     * @param path The path to register the files for.
     * @param directory The directory to register the files from.
     * @param options The options for the directory.
     * @param options.defaults The default files to serve if no file is specified, defaults to ["index.html", "default.html"]
     * @example
     * ```ts
     * server.registerFilesFromDirectory("/static/:file", Path.join(Script.directory, "html"), {
     *   defaults: ["index.html", "index.htm"]
     * })
     * ```
     */
    registerFilesFromDirectory(path: string, directory: string, options?: {
      defaults?: string[]
    }): void

    /**
     * Register an auto-generated directory browser for the specified path.
     * Subpaths that resolve to a file are streamed back as-is; subpaths
     * that resolve to a directory are rendered as a simple HTML index
     * with links to each entry.
     * @param path The path to register the browser for. Must include a
     * single path variable, e.g. "/browse/:path".
     * @param directory The directory to browse.
     * @example
     * ```ts
     * server.registerDirectoryBrowser("/browse/:path", Path.join(Script.directory, "data"))
     * ```
     */
    registerDirectoryBrowser(path: string, directory: string): void

    /**
     * Registers a websocket handler for the specified path.
     * @param path The path to register the websocket handler for.
     * @param handlers The websocket handlers.
     * @param handlers.onPong The function to call when a ping is received.
     * @param handlers.onConnected The function to call when a connection is established.
     * @param handlers.onDisconnected The function to call when a connection is disconnected.
     * @param handlers.handleText The function to call when a text message is received.
     * @param handlers.handleBinary The function to call when a binary message is received.
     * @example
     * ```ts
     * server.registerWebsocket("/ws", {
     *   onPong: (session) => {
     *     session.writeText("received pong")
     *   },
     *   onConnected: (session) => {
     *     connectedSessions.push(session)
     *   },
     *   onDisconnected: (session) => {
     *     connectedSessions.splice(connectedSessions.indexOf(session), 1)
     *   },
     *   handleText: (session, text) => {
     *     // receive text
     *     session.writeText("some response text")
     *   },
     *   handleBinary: (session, data) => {
     *     // receive binary
     *   }
     * })
     * ```
     */
    registerWebsocket(path: string, handlers: {
      onPong?: (session: WebSocketSession) => void
      onConnected?: (session: WebSocketSession) => void
      onDisconnected?: (session: WebSocketSession) => void
      handleText?: (session: WebSocketSession, text: string) => void
      handleBinary?: (session: WebSocketSession, data: Data) => void
    }): void

    /**
     * Registers an async middleware layer that runs before route handlers.
     * The middleware receives the incoming request and may either:
     *   - resolve with `null` / `undefined` to let the request pass through
     *     to the next middleware or the route handler, or
     *   - resolve with an `HttpResponse` to short-circuit the request — no
     *     subsequent middleware or route handler will run.
     *
     * Layers run in registration order. Throwing or rejecting becomes a
     * 500 response.
     *
     * Common uses: per-request logging, auth checks, CORS headers, rate
     * limiting. For CORS specifically, prefer setting headers on the
     * downstream response inside the middleware that returns `null`.
     *
     * @param handler The middleware function. Always async.
     * @example
     * ```ts
     * // Reject anything without an X-Auth header
     * server.registerMiddleware(async (req) => {
     *   if (!req.headers["x-auth"]) {
     *     return HttpResponse.unauthorized(HttpResponseBody.text("missing token"))
     *   }
     *   return null
     * })
     * ```
     */
    registerMiddleware(handler: (request: HttpRequest) => Promise<HttpResponse | null | undefined>): void

    /**
     * Sets the async handler that runs when no route matches the request.
     * The handler is required to resolve with an `HttpResponse`. Throwing
     * or rejecting becomes a 500 response.
     *
     * Calling this multiple times replaces the previous handler.
     *
     * @param handler The async handler. Resolves with an `HttpResponse`.
     * @example
     * ```ts
     * server.setNotFoundHandler(async (req) => {
     *   return HttpResponse.notFound(HttpResponseBody.text(`No route: ${req.path}`))
     * })
     * ```
     */
    setNotFoundHandler(handler: (request: HttpRequest) => Promise<HttpResponse>): void

    /**
     * Starts the HTTP server.
     * @param options The options for the HTTP server.
     * @param options.port The port to listen on. Defaults to 8080, if specified 0, the server will listen on a random port.
     * @param options.forceIPv4 Whether to force the server to listen on IPv4. Defaults to false.
     * @param options.maxRequestBodySize Maximum accepted request body size in
     *   bytes. A request whose `Content-Length` exceeds this is rejected with
     *   413 before the body is read (guards against memory exhaustion).
     *   Defaults to 50 MB. Values <= 0 are ignored.
     * @param options.maxWebSocketPayloadSize Maximum WebSocket frame payload /
     *   accumulated fragmented-message size in bytes. Frames or messages that
     *   exceed it close the connection with a protocol error. Defaults to
     *   16 MB. Values <= 0 are ignored.
     * @param options.tls Optional TLS configuration. When provided, the server starts as HTTPS using the supplied PKCS#12 identity.
     * @param options.tls.p12 Either an absolute path to a PKCS#12 file (string)
     *   or the raw P12 bytes (`Data`). The `Data` form is useful when the P12
     *   is loaded from Keychain or another in-memory source instead of disk.
     * @param options.tls.password Password for the P12 identity.
     * @param options.tls.minVersion Minimum TLS protocol version. Accepts
     *   `"1.2"` or `"1.3"`. Defaults to `"1.2"`.
     * @param options.tls.maxVersion Maximum TLS protocol version. Accepts
     *   `"1.2"` or `"1.3"`. Defaults to unset (no upper bound).
     * @returns An error message if the server fails to start, or null if the server starts successfully.
     * @example
     * ```ts
     * // HTTPS from a P12 file
     * const err = server.start({
     *   port: 8443,
     *   tls: {
     *     p12: Path.join(Script.directory, "server.p12"),
     *     password: "your-p12-password",
     *   },
     * })
     *
     * // HTTPS with P12 bytes from Keychain, pinned to TLS 1.3
     * const p12Bytes = Keychain.getData("server.p12") // sync, returns Data | null
     * if (!p12Bytes) throw new Error("P12 not found in Keychain")
     * server.start({
     *   port: 8443,
     *   tls: {
     *     p12: p12Bytes,
     *     password: "your-p12-password",
     *     minVersion: "1.3",
     *     maxVersion: "1.3",
     *   },
     * })
     * ```
     */
    start(options?: {
      port?: number
      forceIPv4?: boolean
      maxRequestBodySize?: number
      maxWebSocketPayloadSize?: number
      tls?: {
        p12: string | Data
        password: string
        minVersion?: "1.2" | "1.3"
        maxVersion?: "1.2" | "1.3"
      }
    }): string | null

    /**
     * Stops the HTTP server.
     */
    stop(): void
  }

  interface ArchiveEntry {
    /**
     * The path of the entry.
     */
    readonly path: string
    /**
     * The type of the entry.
     */
    readonly type: "file" | "directory" | "symlink"
    /**
     * Whether the entry is compressed.
     */
    readonly isCompressed: boolean
    /**
     * The compressed size of the entry.
     */
    readonly compressedSize: number
    /**
     * The uncompressed size of the entry.
     */
    readonly uncompressedSize: number
    /** Whether the entry payload is encrypted. Present for entries returned by Archive.list7z. */
    readonly isEncrypted?: boolean
    /**
     * The attributes of the entry.
     */
    readonly fileAttributes: {
      posixPermissions?: number
      modificationDate?: Date
    }
  }

  type ArchiveErrorCode =
    | "invalidArguments"
    | "permissionDenied"
    | "sourceNotFound"
    | "destinationExists"
    | "invalidPasswordOrCorruptArchive"
    | "unsafeEntryPath"
    | "unsupportedEntryType"
    | "archiveLimitExceeded"
    | "cancelled"
    | "outOfSpace"
    | "ioError"
    | "internalError"

  interface ArchiveError extends Error {
    readonly name: "ArchiveError"
    readonly code: ArchiveErrorCode
  }

  interface SevenZipProgress {
    readonly operation: "compress" | "extract"
    readonly path: string
    readonly fractionCompleted: number
  }

  interface SevenZipResult {
    readonly destinationPath: string
    readonly entryCount: number
    /** Present for create7z results. */
    readonly inputBytes?: number
    readonly outputBytes: number
  }

  interface SevenZipTask {
    readonly status: "pending" | "running" | "completed" | "failed" | "cancelled"
    readonly progress: SevenZipProgress
    onProgress: ((progress: SevenZipProgress) => void) | null
    readonly result: Promise<SevenZipResult>
    cancel(): void
    dispose(): void
  }

  interface SevenZipCreateOptions {
    sources: Array<string | { path: string; archivePath?: string }>
    destinationPath: string
    password: string
    encryptHeader?: boolean
    /** This version supports compression level 3. */
    compressionLevel?: 3
    /** This version creates non-solid archives. */
    solid?: false
  }

  interface SevenZipExtractOptions {
    sourcePath: string
    destinationPath: string
    password?: string
    overwrite?: "error"
    maxEntries?: number
    maxEntryUncompressedBytes?: number
    maxUncompressedBytes?: number
    maxExpansionRatio?: number
  }

  interface SevenZipListOptions {
    sourcePath: string
    password?: string
  }

  interface ZipCreateOptions {
    /** File or directory to add to the archive. */
    sourcePath: string
    /** Path of the new ZIP file. The destination must not already exist. */
    destinationPath: string
    /** A 1-128 UTF-8 byte password creates a WinZip AES-256 encrypted archive. NUL is not allowed. */
    password?: string
    /** Includes the source directory name as the archive root. Defaults to false. */
    shouldKeepParent?: boolean
    /** Compression method. Defaults to "deflate". */
    compressionMethod?: "deflate" | "none"
  }

  interface ZipExtractOptions {
    /** Path of the source ZIP file. */
    sourcePath: string
    /** Path of a new destination directory. */
    destinationPath: string
    /** Password for an encrypted ZIP file. Must be 1-128 UTF-8 bytes without NUL. */
    password?: string
    /** Existing destinations are rejected. */
    overwrite?: "error"
    maxEntries?: number
    maxEntryUncompressedBytes?: number
    maxUncompressedBytes?: number
    maxExpansionRatio?: number
  }

  interface ZipArchiveResult {
    readonly destinationPath: string
    readonly entryCount: number
    /** Present for createZip results. */
    readonly inputBytes?: number
    readonly outputBytes: number
  }

  class Archive {
    private constructor()
    /**
     * Opens an archive for specifed path and accessMode.
     * @param path The path of the archive
     * @param accessMode The access mode of the archive, e.g. "update", "read"
     * @param options The options for the archive
     * @param options.pathEncoding The encoding to use for the path, defaults to "utf-8"
     * @returns An Archive object
     * @throws An error if the archive cannot be opened
     */
    static openForMode(
      path: string,
      accessMode: "create" | "update" | "read",
      options?: {
        pathEncoding?: Encoding
      }
    ): Archive

    /** Creates an AES-256 encrypted 7z archive. */
    static create7z(options: SevenZipCreateOptions): SevenZipTask

    /** Extracts a 7z archive into a new destination directory. */
    static extract7z(options: SevenZipExtractOptions): SevenZipTask

    /** Lists the entries in a 7z archive. */
    static list7z(options: SevenZipListOptions): Promise<ArchiveEntry[]>

    /**
     * Creates a ZIP archive. Providing a password uses WinZip AES-256 encryption.
     * ZIP file names remain visible even when entry contents are encrypted.
     */
    static createZip(options: ZipCreateOptions): Promise<ZipArchiveResult>

    /** Extracts a regular or password-protected ZIP archive into a new directory. */
    static extractZip(options: ZipExtractOptions): Promise<ZipArchiveResult>

    /**
     * The path of the archive.
     */
    readonly path: string

    /**
     * The data of the archive.
     */
    readonly data: Data | null

    /**
     * The entries of the archive.
     * @param pathEncoding The encoding to use for the path, defaults to "utf-8"
     * @returns The entries
     */
    entries(pathEncoding?: Encoding): ArchiveEntry[]

    /**
     * The entry paths of the archive.
     * @param encoding The encoding to use for the path, defaults to "utf-8"
     */
    getEntryPaths(encoding?: Encoding): string[]

    /**
     * The entry of the archive.
     * @param path The path of the entry
     * @returns The entry, or null if the entry does not exist
     */
    getEntry(path: string): ArchiveEntry | null

    /**
     * Checks if the archive contains the specified path.
     * @param path The path to check
     */
    contains(path: string): boolean

    /**
     * Add an entry to the archive.
     * @param path The source path
     * @param toPath The destination path
     * @param options The options for the entry
     * @param options.compressionMethod The compression method to use, defaults to "none"
     * @param options.bufferSize The buffer size to use, defaults to 16*1024
     * @returns A promise that resolves when the entry has been added, or rejects with an error.
     */
    addEntry(path: string, toPath: string, options?: {
      compressionMethod?: "deflate" | "none"
      bufferSize?: number
    }): Promise<void>

    /**
     * Add an entry to the archive, this is a synchronous version of addEntry.
     * @param path The source path
     * @param toPath The destination path
     * @param options The options for the entry
     * @param options.compressionMethod The compression method to use, defaults to "none"
     * @param options.bufferSize The buffer size to use, defaults to 16*1024
     * @throws An error if the entry cannot be added
     */
    addEntrySync(path: string, toPath: string, options?: {
      compressionMethod?: "deflate" | "none"
      bufferSize?: number
    }): void

    /**
     * Add a file entry to the archive.
     * @param path The path of the file to add
     * @param uncompressedSize The uncompressed size of the file
     * @param provider The function that provides the file data
     * @param options The options for the entry
     * @param options.compressionMethod The compression method to use, defaults to "none"
     * @param options.bufferSize The buffer size to use, defaults to 16*1024
     * @returns A promise that resolves when the entry has been added, or rejects with an error.
     * @example
     * ```ts
     * archive.addFileEntry(
     *   "file.txt",
     *   1024,
     *   (offset, length) => {
     *     // provide file data
     *   }
     * )
     * ```
     */
    addFileEntry(
      path: string,
      uncompressedSize: number,
      provider: (offset: number, length: number) => Data,
      options?: {
        modificationDate?: Date
        compressionMethod?: "deflate" | "none"
        bufferSize?: number
      }
    ): Promise<void>

    /**
     * Add a file entry to the archive, this is a synchronous version of addFileEntry.
     * @param path The path of the file to add
     * @param uncompressedSize The uncompressed size of the file
     * @param provider The function that provides the file data
     * @param options The options for the entry
     * @param options.compressionMethod The compression method to use, defaults to "none"
     * @param options.bufferSize The buffer size to use, defaults to 16*1024
     * @throws An error if the entry cannot be added
     */
    addFileEntrySync(
      path: string,
      uncompressedSize: number,
      provider: (offset: number, length: number) => Data,
      options?: {
        modificationDate?: Date
        compressionMethod?: "deflate" | "none"
        bufferSize?: number
      }
    ): void

    /**
     * Add a directory entry to the archive.
     * @param path The path of the directory to add
     * @param options The options for the entry
     * @param options.modificationDate The modification date of the directory
     * @param options.compressionMethod The compression method to use, defaults to "none"
     * @param options.bufferSize The buffer size to use, defaults to 16*1024
     * @returns A promise that resolves when the entry has been added, or rejects with an error.
     */
    addDirectoryEntry(
      path: string,
      options?: {
        modificationDate?: Date
        compressionMethod?: "deflate" | "none"
        bufferSize?: number
      }
    ): Promise<void>

    /**
     * Add a directory entry to the archive, this is a synchronous version of addDirectoryEntry.
     * @param path The path of the directory to add
     * @param options The options for the entry
     * @param options.modificationDate The modification date of the directory
     * @param options.compressionMethod The compression method to use, defaults to "none"
     * @param options.bufferSize The buffer size to use, defaults to 16*1024
     * @throws An error if the entry cannot be added
     */
    addDirectoryEntrySync(
      path: string,
      options?: {
        modificationDate?: Date
        compressionMethod?: "deflate" | "none"
        bufferSize?: number
      }
    ): void

    /**
     * Remove an entry from the archive.
     * @param path The path of the entry to remove
     * @param options The options for the entry
     * @param options.bufferSize The buffer size to use, defaults to 16*1024
     * @returns A promise that resolves when the entry has been removed, or rejects with an error.
     */
    removeEntry(path: string, options?: {
      bufferSize?: number
    }): Promise<void>

    /**
     * Remove an entry from the archive, this is a synchronous version of removeEntry.
     * @param path The path of the entry to remove
     * @param options The options for the entry
     * @param options.bufferSize The buffer size to use, defaults to 16*1024
     * @throws An error if the entry cannot be removed
     */
    removeEntrySync(path: string, options?: {
      bufferSize?: number
    }): void

    /**
     * Extract an entry from the archive.
     * @param path The path of the entry to extract
     * @param consumer The consumer to receive the data
     * @param options The options for the entry
     * @param options.bufferSize The buffer size to use, defaults to 16*1024
     * @returns A promise that resolves when the entry has been extracted, or rejects with an error.
     */
    extract(path: string, consumer: (data: Data) => void, options?: {
      bufferSize?: number
    }): Promise<void>

    /**
     * Extract an entry from the archive, this is a synchronous version of extract.
     * @param path The path of the entry to extract
     * @param consumer The consumer to receive the data
     * @param options The options for the entry
     * @param options.bufferSize The buffer size to use, defaults to 16*1024
     * @throws An error if the entry cannot be extracted
     */
    extractSync(path: string, consumer: (data: Data) => void, options?: {
      bufferSize?: number
    }): void

    /**
     * Extract an entry from the archive.
     * @param path The path of the entry to extract
     * @param to The path to extract to
     * @param options The options for the entry
     * @param options.bufferSize The buffer size to use, defaults to 16*1024
     * @param options.allowUncontainedSymlinks Whether to allow uncontained symlinks, defaults to false
     * @returns A promise that resolves when the entry has been extracted, or rejects with an error.
     */
    extractTo(path: string, to: string, options?: {
      bufferSize?: number
      allowUncontainedSymlinks?: boolean
    }): Promise<void>

    /**
     * Extract an entry from the archive, this is a synchronous version of extractTo.
     * @param path The path of the entry to extract
     * @param to The path to extract to
     * @param options The options for the entry
     * @param options.bufferSize The buffer size to use, defaults to 16*1024
     * @param options.allowUncontainedSymlinks Whether to allow uncontained symlinks, defaults to false
     * @throws An error if the entry cannot be extracted
     */
    extractToSync(path: string, to: string, options?: {
      bufferSize?: number
      allowUncontainedSymlinks?: boolean
    }): void
  }

  /**
   * Represents an animation.
   */
  class Animation {
    private constructor()
    /**
     * Delay the animation by the given time.
     * @param time The time to delay in seconds.
     * @returns A new animation.
     */
    delay(time: DurationInSeconds): Animation
    /**
     * Repeat the animation the given number of times.
     * @param count The number of times to repeat the animation.
     * @param autoreverses Whether to reverse the animation after each repeat. Defaults to true.
     * @returns A new animation.
     */
    repeatCount(count: number, autoreverses?: boolean): Animation
    /**
     * Repeat the animation indefinitely.
     * @param autoreverses Whether to reverse the animation after each repeat. Defaults to true.
     * @returns A new animation.
     */
    repeatForever(autoreverses?: boolean): Animation
    // /**
    //  * Set the speed of the animation.
    //  * @param value The speed of the animation.
    //  * @returns A new animation.
    //  */
    // speed(value: number): Animation

    /**
     * Create a default animation.
     */
    static default(): Animation
    /**
     * Create a linear animation.
     * @param duration The duration of the animation in seconds.
     */
    static linear(duration?: DurationInSeconds | null): Animation
    /**
     * Create an ease-in animation.
     * @param duration The duration of the animation in seconds.
     */
    static easeIn(duration?: DurationInSeconds | null): Animation
    /**
     * Create an ease-out animation.
     * @param duration The duration of the animation in seconds.
     */
    static easeOut(duration?: DurationInSeconds | null): Animation
    /**
     * Create an bounce animation.
     * @param options The options for the animation
     * @param options.duration The duration of the animation in seconds.
     * @param options.extraBounce The extra bounce of the animation. 
     */
    static bouncy(options?: {
      duration?: DurationInSeconds
      extraBounce?: number
    }): Animation
    /**
     * Create a smooth animation.
     * @param options The options for the animation
     * @param options.duration The duration of the animation in seconds.
     * @param options.extraBounce The extra bounce of the animation. 
     */
    static smooth(options?: {
      duration?: DurationInSeconds
      extraBounce?: number
    }): Animation
    /**
     * Create a snappy animation.
     * @param options The options for the animation
     * @param options.duration The duration of the animation in seconds.
     * @param options.extraBounce The extra bounce of the animation. 
     */
    static snappy(options?: {
      duration?: DurationInSeconds
      extraBounce?: number
    }): Animation
    /**
     * Create a spring animation.
     * @param options The options for the animation, the options can be either a duration or a response and damping fraction.
     *  - Duration options
     *    - duration: The duration of the animation in seconds.
     *    - bounce: The bounce of the animation.
     *  - Response options
     *    - response: The response of the animation.
     *    - dampingFraction: The damping fraction of the animation.
     * @param options.blendDuration The duration of the animation in seconds.
     */
    static spring(options?: {
      blendDuration?: number
    } & ({
      duration?: DurationInSeconds
      bounce?: number
      response?: never
      dampingFraction?: never
    } | {
      response?: number
      dampingFraction?: number
      duration?: never
      bounce?: never
    })): Animation
    /**
     * Create an interactive spring animation.
     * @param options The options for the animation
     * @param options.response The response of the animation.
     * @param options.dampingFraction The damping fraction of the animation.
     * @param options.blendDuration The duration of the animation in seconds.
     */
    static interactiveSpring(options?: {
      response?: number
      dampingFraction?: number
      blendDuration?: number
    }): Animation
    /**
     * Create an interpolating spring animation.
     * @param options The options for the animation, the options can be either a duration or a mass, stiffness, damping and initial velocity.
     *  - Duration options
     *    - duration: The duration of the animation in seconds.
     *    - bounce: The bounce of the animation.
     *    - initialVelocity: The initial velocity of the animation.
     *  - Mass options
     *    - mass: The mass of the animation.
     *    - stiffness: The stiffness of the animation.
     *    - damping: The damping of the animation.
     *    - initialVelocity: The initial velocity of the animation.
     */
    static interpolatingSpring(options?: {
      mass?: number
      stiffness: number
      damping: number
      initialVelocity?: number
    } | {
      duration?: DurationInSeconds
      bounce?: number
      initialVelocity?: number
      mass?: never
      stiffness?: never
      damping?: never
    }): Animation
  }

  /**
   * Represents a transition.
   */
  class Transition {
    private constructor()
    animation(animation?: Animation): Transition
    combined(other: Transition): Transition

    /**
     * Create an identity transition.
     */
    static identity(): Transition

    /**
     * Create a move transition.
     * @param edge The edge of the view to move
     */
    static move(edge: Edge): Transition

    /**
     * Create an offset transition.
     * @param position The position of the view, default is { x: 0, y: 0 }
     */
    static offset(position?: Point): Transition

    /**
     * Create a push transition.
     * @param edge The edge of the view to push
     */
    static pushFrom(edge: Edge): Transition

    /**
     * Create an opacity transition.
     */
    static opacity(): Transition

    /**
     * Create a scale transition.
     * @param scale The scale of the view, default is 1
     * @param anchor The anchor of the scale, default is "center"
     */
    static scale(scale?: number, anchor?: Point | KeywordPoint): Transition

    /**
     * Create a slide transition.
     */
    static slide(): Transition

    /**
     * Create a fade transition.
     * @param duration The duration of the animation in seconds.
     */
    static fade(duration?: DurationInSeconds): Transition

    /**
     * Create a flip transition from the left.
     * @param duration The duration of the animation in seconds.
     */
    static flipFromLeft(duration?: DurationInSeconds): Transition

    /**
     * Create a flip transition from the bottom.
     * @param duration The duration of the animation in seconds.
     */
    static flipFromBottom(duration?: DurationInSeconds): Transition

    /**
     * Create a flip transition from the right.
     * @param duration The duration of the animation in seconds.
     */
    static flipFromRight(duration?: DurationInSeconds): Transition

    /**
     * Create a flip transition from the top.
     * @param duration The duration of the animation in seconds.
     */
    static flipFromTop(duration?: DurationInSeconds): Transition

    /**
     * Create an asymmetric transition.
     * @param insertion The transition to use for insertion.
     * @param removal The transition to use for removal.
     */
    static asymmetric(insertion: Transition, removal: Transition): Transition
  }

  class Observable<T> {
    private constructor(initialValue: T)
    value: T
    setValue: (value: T) => void
    subscribe: (callback: (value: T, oldValue: T) => void) => void
    unsubscribe: (callback: (value: T, oldValue: T) => void) => void
    dispose(): void
  }

  function withAnimation(body: () => void): Promise<void>
  function withAnimation(animation: Animation, body: () => void): Promise<void>
  function withAnimation(animation: Animation, completionCriteria: "logicallyComplete" | "removed", body: () => void): Promise<void>

  namespace Thread {

    /**
     * Whether the current thread is the main thread
     */
    const isMainThread: boolean

    /**
     * Runs a function in the main thread, it's useful when you want to update the UI, it can't switch back to the current thread.
     * @param execute The function to run
     */
    function runInMain(execute: () => void): void

    /**
     * Runs a function in the background thread, it's useful when you want to do some background work, it will switch back to the current thread and return the result.
     * @param execute The function to run, it can return a promise or a value
     * @returns The result of the function
     */
    function runInBackground<T>(execute: () => Promise<T> | T): Promise<T>
  }

  class EditMode {
    private constructor()

    readonly value: "active" | "inactive" | "transient" | "unknown"
    readonly isEditing: boolean

    static active(): EditMode
    static inactive(): EditMode
    static transient(): EditMode
  }

  /**
   * Represents the result of an open URL action.
   * This is used in the `openURL` view modifier.
   */
  class OpenURLActionResult {
    private constructor()

    type: string

    static handled(): OpenURLActionResult
    static discarded(): OpenURLActionResult

    /**
     * The handler asks the system to open the modified URL.
     * @param options 
     * @param options.url The URL that the handler asks the system to open.
     * @param options.prefersInApp Whether the handler prefers to open the URL in the app.
     */
    static systemAction(options?: {
      url?: string
      prefersInApp: boolean
    }): OpenURLActionResult
  }

  namespace IntentMemoryStorage {
    function get<T>(key: string, options?: {
      shared?: boolean
    }): T | null
    function set(key: string, value: any, options?: {
      shared?: boolean
    }): void
    function remove(key: string, options?: {
      shared?: boolean
    }): void
    function contains(key: string, options?: {
      shared?: boolean
    }): boolean
    function clear(): void
    function keys(): string[]
  }

  /**
   * Represents the customizations of a tab view section.
   * @available iOS 18.4+
   */
  class TabViewCustomizationSection {
    private constructor()
    readonly tabOrder: string[] | null
    resetTabOrder(): void
  }

  /**
   * Represents the customizations of a tab view tab.
   * @available iOS 18.4+
   */
  class TabViewCustomizationTab {
    private constructor()
    readonly tabBarVisibility: Visibility
    sidebarVisibility: Visibility
  }

  /**
   * Represents the customizations of a tab view.
   * This is used in the `tabViewCustomization` view modifier.
   * @available iOS 18.0+
   */
  class TabViewCustomization {
    constructor()
    /**
     * Create a TabViewCustomization from data.
     * @param data The data to create the TabViewCustomization from, use the `toData` method to create the data.
     * @returns The TabViewCustomization or null if the data is invalid.
     */
    static fromData(data: Data): TabViewCustomization | null

    /**
     * Get the section with the given id.
     * @param id The id of the section.
     * @returns The section or null if the section is not found.
     * @available iOS 18.4+
     */
    getSection(id: string): TabViewCustomizationSection | null

    /**
     * Get the tab with the given id.
     * @param id The id of the tab.
     * @returns The tab or null if the tab is not found.
     * @available iOS 18.4+
     */
    getTab(id: string): TabViewCustomizationTab | null

    /**
     * Reset the section order.
     */
    resetSectionOrder(): void

    /**
     * Reset the tab visibility.
     */
    resetVisibility(): void

    /**
     * Convert the TabViewCustomization to data. You can use this to save the customization to a file or the Storage.
     * @returns The data or null if the TabViewCustomization is invalid.
     */
    toData(): Data | null
  }

  /**
   * Represents the ID of a namespace. You cannot create a NamespaceID instance, it is created by the `NamespaceReader` view.
   */
  abstract class NamespaceID {
    readonly hasValue: number
  }

  /**
   * A class that defines the configuration of the Liquid Glass material.
   * @available iOS 26.0+
   */
  class UIGlass {
    private constructor()
    /**
     * Returns a new instance configured to be interactive. Defaults to true.
     */
    interactive(value?: boolean): UIGlass
    /**
     * Returns a new instance with a configured tint color.
     */
    tint(color: Color): UIGlass

    /**
     * The clear variant of glass.
     */
    static clear(): UIGlass
    /**
     * The identity variant of glass. When applied, your content remains unaffected as if no glass effect was applied.
     */
    static regular(): UIGlass
    /**
     * The regular variant of the Liquid Glass material.
     */
    static identity(): UIGlass
  }

  /**
   * Format style for chart axis tick labels (mirrors SwiftUI Foundation's `FormatStyle` family).
   * Use it as the `format` field of a `chartXAxis` / `chartYAxis` value-label config when you need
   * fraction-digit precision, a fixed currency code, or a non-default date / time style. The
   * existing string-token shortcuts (`'number'` / `'percent'` / `'currency'` / `'date'` / `'time'`
   * / `'dateTime'`) keep working unchanged — use this class only when you need extra options.
   *
   * - `number` / `percent` / `currency`: applies to `Double`-plottable axes.
   * - `currency` defaults to the device locale's currency code; pass `currencyCode: 'CNY'` etc.
   *   to override.
   * - `date` / `time` / `dateTime`: applies to `Date`-plottable axes; mirrors the
   *   `Date.formatted(date:time:)` style enums.
   *
   * @example
   * ```ts
   * <Chart chartYAxis={{
   *   valueLabel: {
   *     format: ChartAxisLabelFormat.currency({ currencyCode: "CNY", fractionDigits: 2 })
   *   }
   * }}>...</Chart>
   * ```
   */
  class ChartAxisLabelFormat {
    private constructor()
    /**
     * Numeric format. Optional `fractionDigits` (max) / `minFractionDigits` (min).
     * Default produces an integer-style render.
     */
    static number(opts?: {
      fractionDigits?: number
      minFractionDigits?: number
    }): ChartAxisLabelFormat
    /**
     * Percent format (formats the underlying `Double`, e.g. `0.42` → `42%`).
     */
    static percent(opts?: {
      fractionDigits?: number
      minFractionDigits?: number
    }): ChartAxisLabelFormat
    /**
     * Currency format. `currencyCode` defaults to the device locale's currency.
     * Use `fractionDigits` to override the default decimal places for that currency.
     */
    static currency(opts?: {
      fractionDigits?: number
      minFractionDigits?: number
      currencyCode?: string
    }): ChartAxisLabelFormat
    /**
     * Date-only format. `dateStyle` defaults to `'numeric'` when omitted.
     */
    static date(opts?: {
      dateStyle?: 'omitted' | 'numeric' | 'abbreviated' | 'long' | 'complete'
    }): ChartAxisLabelFormat
    /**
     * Time-only format. `timeStyle` defaults to `'shortened'` when omitted.
     */
    static time(opts?: {
      timeStyle?: 'omitted' | 'shortened' | 'standard' | 'complete'
    }): ChartAxisLabelFormat
    /**
     * Combined date + time format. Defaults to `dateStyle: 'numeric'`, `timeStyle: 'shortened'`.
     */
    static dateTime(opts?: {
      dateStyle?: 'omitted' | 'numeric' | 'abbreviated' | 'long' | 'complete'
      timeStyle?: 'omitted' | 'shortened' | 'standard' | 'complete'
    }): ChartAxisLabelFormat
  }

  namespace AppStore {
    /**
     * Apens a modal that will allow user to interact with a product in the App Store without leaving the Scripting app.
     * @param id The identifier of the app to open in the App Store.
     * @returns A promise that resolves when the modal is closed. Or throws an error if there was already a modal open.
     */
    function presentApp(id: string): Promise<void>
    /**
     * Dismiss the modal that was opened using `presentApp`.
     */
    function dismissApp(): Promise<void>
  }

  /**
   * The quality of the video produced by `VideoEditor.present`.
   */
  type VideoEditorQuality =
    | 'high'
    | 'medium'
    | 'low'
    | '640x480'
    | 'iFrame1280x720'
    | 'iFrame960x540'

  type VideoEditorPresentOptions = {
    /**
     * The file path of the video to trim.
     */
    filePath: string
    /**
     * The maximum duration, in seconds, that the trimmed video is allowed to have.
     * Defaults to `600`. Set it to `0` to specify no maximum duration.
     */
    maximumDuration?: number
    /**
     * The quality of the trimmed video. Defaults to `'medium'`.
     */
    quality?: VideoEditorQuality
  }

  /**
   * Trim a video using the system video editing interface.
   *
   *
   */
  namespace VideoEditor {
    /**
     * Whether the video at the given file path can be trimmed.
     * Resolves `false` when the file does not exist or its format is not supported.
     * @param filePath The file path of the video to check.
     */
    function canEditVideo(filePath: string): Promise<boolean>
    /**
     * Presents the video editing interface for the given video.
     *
     * The trimmed video is written to a new file in the temporary directory, copy or move it
     * if you need to keep it.
     * @returns A promise that resolves with the file path of the trimmed video, or `null` if the
     * user cancelled. It throws an error if the video cannot be edited, or if an editor is
     * already presented.
     */
    function present(options: VideoEditorPresentOptions): Promise<string | null>
    /**
     * Dismisses the video editing interface that was opened using `present`.
     * The pending `present` promise resolves with `null`, as if the user cancelled.
     */
    function dismiss(): Promise<void>
  }

  namespace SQLite {
    type Configuration = {
      foreignKeysEnabled: boolean
      readonly: boolean
      label: string | null
      busyMode: "immediateError" | DurationInSeconds
      journalMode: "wal" | "default"
      maximumReaderCount: number
    }

    type ColumnInfo = {
      name: string
      type: string
      defaultValueSQL: string | null
      isNotNull: boolean
      primaryKeyIndex: number
    }

    type PrimaryKeyInfo = {
      columns: string[]
      rowIDColumn: string | null
      isRowID: boolean
    }

    type ForeignKeyInfo = {
      id: number
      originColumns: string[]
      destinationTable: string
      destinationColumns: string[]
      mapping: {
        origin: string
        destination: string
      }[]
    }

    type IndexInfo = {
      name: string
      columns: string[]
      isUnique: boolean
      origin: "createIndex" | "primaryKeyConstraint" | "uniqueConstraint"
    }

    type DatabaseValue = string | number | boolean | Data | Date | null

    type DatabaseCollation = "binary" | "rtrim" | "nocase" | "caseInsensitiveCompare" | "localizedCaseInsensitiveCompare" | "localizedCompare" | "localizedStandardCompare" | "unicodeCompare"

    type ForeignKeyAction = "cascade" | "restrict" | "setNull" | "setDefault"

    type ColumnReferences = {
      table: string
      column?: string
      onDelete?: ForeignKeyAction
      onUpdate?: ForeignKeyAction
      deferred?: boolean
    }

    type ColumnDefinition = {
      name: string
      type: string
      primaryKey?: boolean
      autoIncrement?: boolean
      notNull?: boolean
      unique?: boolean
      indexed?: boolean
      checkSQL?: string
      collation?: DatabaseCollation
      defaultValue?: DatabaseValue
      defaultSQL?: string
      references?: ColumnReferences
    }

    type Arguments = DatabaseValue[] | Record<string, DatabaseValue>

    type TransactionStep = {
      sql: string
      args?: Arguments | null
    }

    class Database {
      private constructor()

      schemaVersion(): Promise<number>

      tableExists(tableName: string, schemaName?: string): Promise<boolean>
      isTableHasUniqueKeys(tableName: string, uniqueKeys: string[]): Promise<boolean>

      columnsIn(tableName: string, schemaName?: string): Promise<ColumnInfo[]>

      primaryKey(tableName: string, schemaName?: string): Promise<PrimaryKeyInfo>
      foreignKeys(tableName: string, schemaName?: string): Promise<ForeignKeyInfo[]>
      indexes(tableName: string, schemaName?: string): Promise<IndexInfo[]>

      execute(sql: string, arguments?: Arguments): Promise<void>

      transaction(steps: TransactionStep[], options?: {
        kind?: "deferred" | "immediate" | "exclusive"
      }): Promise<void>

      fetchAll<T>(sql: string, arguments?: Arguments): Promise<T[]>
      fetchSet<T>(sql: string, arguments?: Arguments): Promise<T[]>
      fetchOne<T>(sql: string, arguments?: Arguments): Promise<T>

      createTable(name: string, options: {
        columns: ColumnDefinition[]
        ifNotExists?: boolean
      }): Promise<void>
      renameTable(name: string, newName: string): Promise<void>
      dropTable(name: string): Promise<void>

      createIndex(name: string, options: {
        table: string
        columns: string[]
        unique?: boolean
        ifNotExists?: boolean
        condition?: string
      }): Promise<void>
      dropIndex(name: string): Promise<void>
      dropIndexOn(tableName: string, columns: string[]): Promise<void>
    }

    function open(path: string, configuration?: Configuration): Database
    function openInMemory(name: string, configuration?: Configuration): Database
  }

  /**
   * Apple Intelligence Language Model Session.
   */
  class LanguageModelSession {

    /**
     * Whether the language model session is available on the current device.
     */
    static readonly isAvailable: boolean

    /**
     * Creates a new language model session.
     * @param options The options for the language model session.
     * @param options.instructions Instructions that control the model’s behavior.
     */
    constructor(options?: {
      instructions?: string
    })

    /**
     * A Boolean value that indicates a response is being generated.
     */
    readonly isResponding: boolean

    /**
     * Requests that the system eagerly load the resources required for this session into memory and optionally caches a prefix of your prompt.
     * @param promptPrefix The prompt prefix to cache.
     */
    prewarm(promptPrefix?: string): void

    /**
     * Produces a response to a prompt.
     * @param prompt A prompt for the model to respond to.
     * @param options GenerationOptions that control how tokens are sampled from the distribution the model produces.
     * @param options.temperature The temperature (0.0 ~ 1.0) to use when sampling from the distribution. A higher temperature results in more random output.
     * @param options.maxResponseTokens The maximum number of tokens to generate in the response.
     * @param options.schema The expected output JSON schema.
     * @returns A response to the prompt. `content` is the text response and `json` is the parsed JSON response, the `json` could be `null` if the response not contains valid JSON.
     */
    respond<T>(prompt: string, options?: {
      temperature?: number
      maxResponseTokens?: number
      schema?: JSONSchemaObject
    }): Promise<{
      content: string
      json: T | null
    }>

    /**
     * Produces a stream of responses to a prompt.
     * @param prompt A prompt for the model to respond to.
     * @param options GenerationOptions that control how tokens are sampled from the distribution the model produces.
     * @param options.temperature The temperature (0.0 ~ 1.0) to use when sampling from the distribution. A higher temperature results in more random output.
     * @param options.maxResponseTokens The maximum number of tokens to generate in the response.
     * @returns A stream of responses to the prompt.
     */
    streamResponse(prompt: string, options?: {
      temperature?: number
      maxResponseTokens?: number
    }): Promise<ReadableStream>

    /**
     * Releases resources associated with the language model session.
     */
    dispose(): void
  }

  namespace AlarmManager {
    type AlarmState = "scheduled" | "countdown" | "paused" | "alerting"
    type SecondaryButtonBehavior = "countdown" | "custom"
    type AlarmAppIntent = AppIntent<any, AppIntentProtocol.LiveActivityIntent>
    type AlarmUpdateListener = (alarms: Alarm[]) => void

    class Alarm {
      private constructor()
      readonly id: string
      readonly state: AlarmState
      readonly schedule?: Schedule | null
      readonly countdownDuration?: Countdown | null
    }

    class Schedule {
      private constructor()
      readonly type: "fixed" | "relative"
      readonly date?: Date | null
      readonly hour?: number | null
      readonly minute?: number | null
      readonly weekdays?: number[] | null

      static fixed(date: Date): Schedule
      static relative(hour: number, minute: number): Schedule
      static weekly(hour: number, minute: number, weekdays: number[]): Schedule
    }

    class Countdown {
      private constructor()
      readonly preAlert?: number | null
      readonly postAlert?: number | null

      static create(options?: {
        preAlert?: DurationInSeconds | null
        postAlert?: DurationInSeconds | null
      }): Countdown
    }

    class Button {
      private constructor()
      static create(options: {
        title?: string
        textColor?: Color
        systemImageName?: string
      }): Button
    }

    class Sound {
      private constructor()
      static default(): Sound
      static named(name: string): Sound
    }

    class AlertPresentation {
      private constructor()
      static create(options: {
        title: string
        /**
         * @deprecated The stop button on the alarm's alert UI is now
         * managed by the system as a slider (iOS 26.1+). Custom buttons
         * passed here are ignored on iOS 26.1 and later, and are only
         * used as a fallback on iOS 26.0. Prefer omitting this field.
         */
        stopButton?: Button | null
        secondaryButton?: Button | null
        secondaryBehavior?: SecondaryButtonBehavior | null
      }): AlertPresentation
    }

    class CountdownPresentation {
      private constructor()
      static create(title?: string | null, pauseButton?: Button | null): CountdownPresentation
    }

    class PausedPresentation {
      private constructor()
      static create(title?: string | null, resumeButton?: Button | null): PausedPresentation | null
    }

    class Attributes {
      private constructor()
      static create(options: {
        alert: AlertPresentation
        countdown?: CountdownPresentation | null
        paused?: PausedPresentation | null
        tintColor?: Color
        metadata?: Record<string, string>
        liveActivity?: {
          name: string
        }
      }): Attributes | null
    }
    class Configuration {
      private constructor()
      static alarm(options: {
        schedule?: Schedule | null
        attributes: Attributes
        sound?: Sound | null
        stopIntent?: AlarmAppIntent | null
        secondaryIntent?: AlarmAppIntent | null
      }): Configuration | null

      static timer(options: {
        duration: DurationInSeconds
        attributes: Attributes
        sound?: Sound | null
        stopIntent?: AlarmAppIntent | null
        secondaryIntent?: AlarmAppIntent | null
      }): Configuration | null

      static countdown(options: {
        countdown?: Countdown | null
        schedule?: Schedule | null
        attributes: Attributes
        sound?: Sound | null
        stopIntent?: AlarmAppIntent | null
        secondaryIntent?: AlarmAppIntent | null
      }): Configuration | null
    }

    const isAvailable: boolean

    function alarms(): Promise<Alarm[]>
    function schedule(id: string, configuration: Configuration): Promise<Alarm>
    function cancel(id: string): Promise<boolean>
    function stop(id: string): Promise<boolean>
    function pause(id: string): Promise<boolean>
    function resume(id: string): Promise<boolean>
    function startCountdown(id: string): Promise<boolean>
    function addAlarmUpdateListener(listener: AlarmUpdateListener): void
    function removeAlarmUpdateListener(listener?: AlarmUpdateListener): void
  }

  namespace MediaLibrary {
    type Item = {
      title: string
      persistentID: string
      artist?: string
      albumTitle?: string
      albumArtist?: string
      genre?: string
      composer?: string
      albumTrackNumber?: number
      albumTrackCount?: number
      discNumber?: number
      discCount?: number
      playbackDuration?: number
      playbackStoreID?: string
      isCloudItem?: boolean
      hasProtectedAsset?: boolean
    }

    type Playlist = {
      persistentID: string
      name: string
      trackCount: number
    }

    type Album = {
      title: string
      artist?: string
      persistentID?: string
      trackCount?: number
    }

    type SongQueryOptions = {
      limit?: number
      sortBy?:
      | "title"
      | "artist"
      | "albumTitle"
      | "playbackDuration"
      | "albumTrackNumber"
      ascending?: boolean
    }

    type AlbumQueryOptions = {
      limit?: number
      sortBy?:
      | "title"
      | "artist"
      | "trackCount"
      ascending?: boolean
    }

    type PlaylistQueryOptions = {
      limit?: number
      sortBy?:
      | "name"
      | "trackCount"
      ascending?: boolean
    }

    type ArtistQueryOptions = {
      limit?: number
      ascending?: boolean
    }

    type SongFilter = {
      title?: string
      artist?: string
      albumTitle?: string
      genre?: string
      composer?: string
      persistentID?: string
    }

    function getSongs(
      filter?: SongFilter,
      options?: SongQueryOptions
    ): Promise<Item[]>

    function getSongByPersistentID(
      persistentID: string
    ): Promise<Item | null>

    function getAlbums(
      options?: AlbumQueryOptions
    ): Promise<Album[]>

    function getAlbumSongs(
      albumTitle: string,
      options?: SongQueryOptions
    ): Promise<Item[]>

    function getArtists(
      options?: ArtistQueryOptions
    ): Promise<string[]>

    function getArtistSongs(
      artist: string,
      options?: SongQueryOptions
    ): Promise<Item[]>

    function getPlaylists(
      options?: PlaylistQueryOptions
    ): Promise<Playlist[]>

    function getPlaylistSongs(
      playlistPersistentID: string,
      options?: SongQueryOptions
    ): Promise<Item[]>

    function getArtwork(
      persistentID: string,
      size?: {
        width: number
        height: number
      }
    ): Promise<UIImage | null>
  }

  /**
   * Provides authenticated access to the GitHub REST API.
   *
   * The API requires a personal access token configured in
   * Settings → GitHub. Each script and shared skill maintains its own per-capability
   * authorization state — the first call to a capability prompts the user to allow or deny
   * it. Tokens are stored in the iCloud-synchronized Keychain and are never readable from JS.
   *
   * Extension hosts (Widget, Keyboard, Notification, Share) cannot present the authorization
   * UI; if a capability has not yet been granted in the main app, calls there will fail with
   * a "permission not granted in this context" error.
   */
  namespace GitHub {
    /**
     * The 13 permission identifiers a script or skill can be granted.
     */
    type Permission =
      | "read_profile"
      | "read_repos"
      | "read_contents"
      | "write_contents"
      | "read_issues"
      | "write_issues"
      | "read_pull_requests"
      | "write_pull_requests"
      | "read_actions"
      | "write_actions"
      | "search_repositories"
      | "search_issues"
      | "search_code"

    type Availability = {
      /** True when access is available and a token is configured. */
      available: boolean
      /** True when the current access requirements are not met. */
      proRequired: boolean
      /** True if a personal access token is configured in the keychain. */
      tokenConfigured: boolean
    }

    type SortDirection = "asc" | "desc"

    type ArchiveFormat = "zipball" | "tarball"

    /** Optional commit identity passed to write APIs. */
    type CommitterIdentity = {
      name: string
      email: string
      /** ISO-8601 timestamp. */
      date?: string
    }

    /**
     * Synchronous availability probe. Returns true when access is available and a token is configured.
     * Does not consult per-script permission state — use it for capability discovery, not gating.
     */
    function isAvailable(): boolean

    /** Detailed availability snapshot — see {@link Availability}. */
    function getAvailability(): Availability

    /**
     * Read-only inspection of the current scope's permission state. Does not prompt the user
     * and does not require a configured token. Returns `"unset"` when called outside
     * a context that has a script/skill scope.
     */
    function getPermissionStatus(options: { permission: Permission }): Promise<"allowed" | "denied" | "unset">

    /**
     * Bulk authorization request. Useful at script startup to grant several capabilities at
     * once instead of letting them prompt one by one on first use.
     *
     * Behavior:
     * - Throws `tokenNotConfigured` if no token is configured and other access checks pass.
     * - Permissions already `allowed` or `denied` are NOT shown in the prompt.
     * - If every requested permission is already recorded, no sheet is shown.
     * - In environments without a presenting view controller (Widget / Keyboard / Notification /
     *   Share extensions), no sheet is shown either.
     * - If a sheet is shown:
     *   - "Allow Selected" persists the checked permissions as `allowed`; unchecked ones stay `unset`.
     *   - "Deny All" persists every permission in this batch as `denied`.
     *   - "Cancel" persists nothing.
     * - The resolved value is the FINAL set of permissions in the `allowed` state for this scope
     *   among those requested (already-allowed ∪ newly-approved).
     *
     * Pass no argument (or omit/empty array) to request all 13 permissions.
     */
    function requestPermissions(permissions?: Permission[]): Promise<Permission[]>

    /** GET /user — returns the authenticated user. Permission: `read_profile`. */
    function getViewer(): Promise<Record<string, any>>

    /** GET /repos/{owner}/{repo} — Permission: `read_repos`. */
    function getRepo(options: { owner: string; repo: string }): Promise<Record<string, any>>

    /** GET /user/repos — Permission: `read_repos`. */
    function listRepos(options?: {
      visibility?: "all" | "public" | "private"
      affiliation?: string
      type?: "all" | "owner" | "public" | "private" | "member"
      sort?: "created" | "updated" | "pushed" | "full_name"
      direction?: SortDirection
      perPage?: number
      page?: number
    }): Promise<Record<string, any>[]>

    /** GET /users/{username}/repos — Permission: `read_repos`. */
    function listUserRepos(options: {
      username: string
      sort?: "created" | "updated" | "pushed" | "full_name"
      direction?: SortDirection
      type?: "all" | "owner" | "member"
      perPage?: number
      page?: number
    }): Promise<Record<string, any>[]>

    /** GET /repos/{owner}/{repo}/branches — Permission: `read_repos`. */
    function listBranches(options: {
      owner: string
      repo: string
      protected?: boolean
      perPage?: number
      page?: number
    }): Promise<Record<string, any>[]>

    /** GET /repos/{owner}/{repo}/branches/{branch} — Permission: `read_repos`. */
    function getBranch(options: {
      owner: string
      repo: string
      branch: string
    }): Promise<Record<string, any>>

    /** GET /repos/{owner}/{repo}/commits — Permission: `read_repos`. */
    function listCommits(options: {
      owner: string
      repo: string
      sha?: string
      path?: string
      author?: string
      /** ISO-8601 timestamp. */
      since?: string
      /** ISO-8601 timestamp. */
      until?: string
      perPage?: number
      page?: number
    }): Promise<Record<string, any>[]>

    /** GET /repos/{owner}/{repo}/compare/{base}...{head} — Permission: `read_repos`. */
    function compareCommits(options: {
      owner: string
      repo: string
      base: string
      head: string
    }): Promise<Record<string, any>>

    /**
     * GET /repos/{owner}/{repo}/contents/{path} — Returns either a file metadata object
     * (with `content` base64) or an array of entries when `path` is a directory.
     * Permission: `read_contents`.
     */
    function getContent(options: {
      owner: string
      repo: string
      path: string
      ref?: string
    }): Promise<Record<string, any> | Record<string, any>[]>

    /**
     * Same as {@link getContent} but with the file decoded as UTF-8 text in `result.text`.
     * Throws if the file is not valid UTF-8 or larger than ~1 MB (use {@link getRawContent}
     * or {@link getBlob} instead). Permission: `read_contents`.
     */
    function getTextContent(options: {
      owner: string
      repo: string
      path: string
      ref?: string
    }): Promise<Record<string, any> & { text: string }>

    /**
     * PUT /repos/{owner}/{repo}/contents/{path} — Creates or updates a file.
     * `content` accepts a string (encoded as UTF-8), a {@link Data} buffer, an
     * `ArrayBuffer`, or a `Uint8Array`. Provide `sha` to update an existing file.
     * Permission: `write_contents`.
     */
    function putContent(options: {
      owner: string
      repo: string
      path: string
      message: string
      content: string | Data | ArrayBuffer | Uint8Array
      sha?: string
      branch?: string
      committer?: CommitterIdentity
      author?: CommitterIdentity
    }): Promise<Record<string, any>>

    /**
     * DELETE /repos/{owner}/{repo}/contents/{path} — Deletes a file. `sha` is required.
     * Permission: `write_contents`.
     */
    function deleteContent(options: {
      owner: string
      repo: string
      path: string
      message: string
      sha: string
      branch?: string
      committer?: CommitterIdentity
      author?: CommitterIdentity
    }): Promise<Record<string, any>>

    /**
     * GET /repos/{owner}/{repo}/contents/{path} with `Accept: application/vnd.github.raw`.
     * Returns the raw file bytes. Use this for binary files. Permission: `read_contents`.
     */
    function getRawContent(options: {
      owner: string
      repo: string
      path: string
      ref?: string
    }): Promise<Data>

    /**
     * GET /repos/{owner}/{repo}/git/blobs/{sha} with raw accept — returns the blob bytes.
     * Permission: `read_contents`.
     */
    function getBlob(options: {
      owner: string
      repo: string
      sha: string
    }): Promise<Data>

    /**
     * GET /repos/{owner}/{repo}/{format}/{ref?} — Downloads a repository archive.
     * `format` defaults to `"zipball"`; pass `"tarball"` for a tar.gz. `ref` defaults
     * to the repository's default branch. Permission: `read_contents`.
     */
    function downloadArchive(options: {
      owner: string
      repo: string
      format?: ArchiveFormat
      ref?: string
    }): Promise<Data>

    /** GET /repos/{owner}/{repo}/issues — Permission: `read_issues`. */
    function listIssues(options: {
      owner: string
      repo: string
      state?: "open" | "closed" | "all"
      labels?: string
      assignee?: string
      creator?: string
      mentioned?: string
      sort?: "created" | "updated" | "comments"
      direction?: SortDirection
      since?: string
      perPage?: number
      page?: number
    }): Promise<Record<string, any>[]>

    /** GET /repos/{owner}/{repo}/issues/{issueNumber} — Permission: `read_issues`. */
    function getIssue(options: {
      owner: string
      repo: string
      issueNumber: number
    }): Promise<Record<string, any>>

    /** POST /repos/{owner}/{repo}/issues — Permission: `write_issues`. */
    function createIssue(options: {
      owner: string
      repo: string
      title: string
      body?: string
      assignees?: string[]
      labels?: string[]
      milestone?: number
    }): Promise<Record<string, any>>

    /** GET /repos/{owner}/{repo}/issues/{issueNumber}/comments — Permission: `read_issues`. */
    function listIssueComments(options: {
      owner: string
      repo: string
      issueNumber: number
      sort?: "created" | "updated"
      direction?: SortDirection
      since?: string
      perPage?: number
      page?: number
    }): Promise<Record<string, any>[]>

    /** POST /repos/{owner}/{repo}/issues/{issueNumber}/comments — Permission: `write_issues`. */
    function createIssueComment(options: {
      owner: string
      repo: string
      issueNumber: number
      body: string
    }): Promise<Record<string, any>>

    /** GET /repos/{owner}/{repo}/pulls — Permission: `read_pull_requests`. */
    function listPullRequests(options: {
      owner: string
      repo: string
      state?: "open" | "closed" | "all"
      head?: string
      base?: string
      sort?: "created" | "updated" | "popularity" | "long-running"
      direction?: SortDirection
      perPage?: number
      page?: number
    }): Promise<Record<string, any>[]>

    /** GET /repos/{owner}/{repo}/pulls/{pullNumber} — Permission: `read_pull_requests`. */
    function getPullRequest(options: {
      owner: string
      repo: string
      pullNumber: number
    }): Promise<Record<string, any>>

    /** GET /repos/{owner}/{repo}/pulls/{pullNumber}/files — Permission: `read_pull_requests`. */
    function listPullRequestFiles(options: {
      owner: string
      repo: string
      pullNumber: number
      perPage?: number
      page?: number
    }): Promise<Record<string, any>[]>

    /** POST /repos/{owner}/{repo}/pulls — Permission: `write_pull_requests`. */
    function createPullRequest(options: {
      owner: string
      repo: string
      title: string
      head: string
      base: string
      body?: string
      draft?: boolean
      maintainerCanModify?: boolean
    }): Promise<Record<string, any>>

    /** GET /repos/{owner}/{repo}/actions/workflows — Permission: `read_actions`. */
    function listWorkflows(options: {
      owner: string
      repo: string
    }): Promise<Record<string, any>>

    /**
     * GET /repos/{owner}/{repo}/actions/workflows/{workflow}/runs — `workflow` accepts a
     * filename like `"ci.yml"` or a numeric workflow id as a string. Permission: `read_actions`.
     */
    function listWorkflowRuns(options: {
      owner: string
      repo: string
      workflow: string
      actor?: string
      branch?: string
      event?: string
      status?: string
      created?: string
      excludePullRequests?: boolean
      checkSuiteId?: number
      headSha?: string
      perPage?: number
      page?: number
    }): Promise<Record<string, any>>

    /**
     * POST /repos/{owner}/{repo}/actions/workflows/{workflow}/dispatches — Triggers a
     * `workflow_dispatch` event. Resolves to `void` on success (HTTP 204). The keys of
     * `inputs` are passed through to GitHub as-is — they correspond to the workflow's
     * declared inputs and are NOT auto-converted to snake_case. Permission: `write_actions`.
     */
    function dispatchWorkflow(options: {
      owner: string
      repo: string
      workflow: string
      ref: string
      inputs?: Record<string, any>
    }): Promise<void>

    /** GET /search/repositories — `query` is sent as `q`. Permission: `search_repositories`. */
    function searchRepositories(options: {
      query: string
      sort?: "stars" | "forks" | "help-wanted-issues" | "updated"
      order?: SortDirection
      perPage?: number
      page?: number
    }): Promise<Record<string, any>>

    /** GET /search/issues — `query` is sent as `q`. Permission: `search_issues`. */
    function searchIssues(options: {
      query: string
      sort?:
      | "comments"
      | "reactions"
      | "reactions-+1"
      | "reactions--1"
      | "reactions-smile"
      | "reactions-thinking_face"
      | "reactions-heart"
      | "reactions-tada"
      | "interactions"
      | "created"
      | "updated"
      order?: SortDirection
      perPage?: number
      page?: number
    }): Promise<Record<string, any>>

    /** GET /search/code — `query` is sent as `q`. Permission: `search_code`. */
    function searchCode(options: {
      query: string
      sort?: "indexed"
      order?: SortDirection
      perPage?: number
      page?: number
    }): Promise<Record<string, any>>

    /** GET /repos/{owner}/{repo}/releases — Permission: `read_repos`. */
    function listReleases(options: {
      owner: string
      repo: string
      perPage?: number
      page?: number
    }): Promise<Record<string, any>[]>

    /** GET /repos/{owner}/{repo}/releases/latest — Permission: `read_repos`. */
    function getLatestRelease(options: {
      owner: string
      repo: string
    }): Promise<Record<string, any>>

    /** GET /repos/{owner}/{repo}/releases/{releaseId}/assets — Permission: `read_repos`. */
    function listReleaseAssets(options: {
      owner: string
      repo: string
      releaseId: number
      perPage?: number
      page?: number
    }): Promise<Record<string, any>[]>

    /**
     * GET /repos/{owner}/{repo}/releases/assets/{assetId} with `Accept: application/octet-stream`.
     * Follows GitHub's redirect to fetch the asset bytes. Permission: `read_repos`.
     */
    function downloadReleaseAsset(options: {
      owner: string
      repo: string
      assetId: number
    }): Promise<Data>
  }


  /**
   * Result of executing a shell command via `Shell.run` or a Python code
   * snippet via `Python.run`.
   *
   * `output` is the combined stdout + stderr (the underlying iOS shell pipes
   * both into a single stream, so they cannot be separated). The caller should
   * inspect `exitCode` to decide whether the command succeeded.
   */
  type ShellExecutionResult = {
    /**
     * Combined stdout + stderr produced by the command.
     */
    output: string;
    /**
     * Process exit code. `0` means success. Non-zero values are surfaced as
     * resolved promises (no rejection), so the caller can handle expected
     * non-zero exits (e.g. `grep` finding no matches).
     */
    exitCode: number;
    /**
     * Whether the command was killed by the timeout limit.
     */
    timedOut: boolean;
    /**
     * Whether the command was cancelled by the caller.
     */
    cancelled: boolean;
  };

  /**
   * Common options for `Shell.run` and `Python.run`.
   */
  type ShellRunOptions = {
    /**
     * Working directory for the command. Resolved relative to the
     * documents directory if a relative path is provided. Tilde (`~/`) is
     * expanded to the documents directory.
     */
    cwd?: string;
    /**
     * Maximum execution time in seconds. Defaults to 120.
     * Note: not honored by `Python.run` in the current version.
     */
    timeout?: number;
    /**
     * Extra environment variables injected for this invocation only.
     * Restored to their previous values after the command finishes.
     */
    env?: Record<string, string>;
    /**
     * Key/value pairs serialized as JSON and exposed to the subprocess via
     * the `SCRIPTING_QUERY_PARAMETERS` environment variable. Values keep their
     * JSON types (boolean/number/null/array/object). Mirrors
     * `Script.queryParameters` for ad-hoc commands.
     */
    queryParameters?: Record<string, any>;
  };

  /**
   * Run shell commands via the embedded `ios_system` runtime.
   *
   * - All `Shell.run` and `Python.run` invocations share a single serial
   *   queue: while one is running, others wait. This is intentional —
   *   `ios_system` and the embedded Python interpreter share global state
   *   (env vars, sys.modules) and cannot run concurrently.
   * - Non-zero exit codes resolve normally; only argument validation errors
   *   reject the promise.
   *
   * @example
   * ```ts
   * const r = await Shell.run("echo hi && pwd", { cwd: "/tmp" })
   * console.log(r.output)   // "hi\n/tmp\n"
   * console.log(r.exitCode) // 0
   * ```
   */
  namespace Shell {
    /**
     * Execute a shell command. Returns when the command exits or the
     * timeout is reached.
     */
    function run(command: string, options?: ShellRunOptions): Promise<ShellExecutionResult>;
  }

  /**
   * Run Python code via the embedded Python interpreter (the same runtime
   * that powers Python index scripts). Code is executed using
   * `python -c <code>`, so it must be self-contained.
   *
   * Shares the serial queue with `Shell.run`. The current version does not
   * honor `options.timeout` because the underlying Python bridge has no
   * timeout primitive — long-running snippets will block subsequent
   * `Shell.run` / `Python.run` calls until they finish.
   *
   * @example
   * ```ts
   * const r = await Python.run("print(1 + 2)")
   * console.log(r.output) // "3\n"
   * ```
   */
  namespace Python {
    /**
     * Execute a Python code snippet. Returns when the snippet exits.
     */
    function run(code: string, options?: ShellRunOptions): Promise<ShellExecutionResult>;

    /**
     * Execute a Python file by absolute filesystem path. The script runs
     * under `__main__` (so `if __name__ == "__main__":` triggers, `__file__`
     * is the given path, and `sys.argv[0]` matches). The directory
     * containing the file is prepended to `sys.path` so sibling modules
     * are importable without manual setup.
     *
     * @example
     * ```ts
     * const r = await Python.runFile("/path/to/script.py", {
     *   queryParameters: { foo: "bar" },
     * })
     * console.log(r.exitCode)
     * ```
     */
    function runFile(path: string, options?: ShellRunOptions): Promise<ShellExecutionResult>;
  }

  // ─── HomeKit ────────────────────────────────────────────────────────────

  /**
   * HomeKit accessory category. Mirrors `HMAccessoryCategoryType*`.
   * Unrecognized categories on newer iOS versions are passed through as
   * raw strings, so this type stays open via `(string & {})`.
   */
  type HMAccessoryCategory =
    | 'other' | 'bridge' | 'fan' | 'garageDoorOpener' | 'lightbulb' | 'doorLock'
    | 'outlet' | 'switch' | 'thermostat' | 'sensor' | 'securitySystem' | 'door'
    | 'window' | 'windowCovering' | 'programmableSwitch' | 'rangeExtender'
    | 'ipCamera' | 'videoDoorbell' | 'airPurifier' | 'airHeater' | 'airConditioner'
    | 'airHumidifier' | 'airDehumidifier' | 'sprinkler' | 'faucet' | 'showerHead'
    | 'television' | 'wifiRouter' | 'audioReceiver' | 'speaker'
    | 'tvSetTopBox' | 'tvStreamingStick' | 'airPort'
    | (string & {})

  /**
   * HomeKit service type. Mirrors `HMServiceType*`. Open-ended (see
   * HMAccessoryCategory).
   */
  type HMServiceType =
    | 'lightbulb' | 'switch' | 'outlet' | 'fan' | 'thermostat' | 'lockMechanism'
    | 'lockManagement' | 'garageDoorOpener' | 'door' | 'window' | 'windowCovering'
    | 'temperatureSensor' | 'humiditySensor' | 'airQualitySensor' | 'lightSensor'
    | 'motionSensor' | 'occupancySensor' | 'smokeSensor' | 'carbonDioxideSensor'
    | 'carbonMonoxideSensor' | 'leakSensor' | 'contactSensor'
    | 'securitySystem' | 'cameraRTPStreamManagement' | 'doorbell'
    | 'battery' | 'accessoryInformation' | 'label' | 'speaker' | 'microphone'
    | 'irrigationSystem' | 'valve' | 'faucet' | 'filterMaintenance'
    | 'statefulProgrammableSwitch' | 'statelessProgrammableSwitch'
    | 'ventilationFan' | 'heaterCooler' | 'humidifierDehumidifier' | 'slats'
    | (string & {})

  /**
   * HomeKit characteristic type. Mirrors `HMCharacteristicType*`. Open-ended.
   *
   * Note: legacy `manufacturer` / `model` / `serialNumber` / `firmwareVersion`
   * characteristic constants were deprecated by Apple in iOS 11. Use the
   * direct `HMAccessory.manufacturer` / `model` / `firmwareVersion`
   * properties instead.
   */
  type HMCharacteristicType =
    | 'powerState' | 'brightness' | 'hue' | 'saturation' | 'colorTemperature'
    | 'currentTemperature' | 'targetTemperature' | 'temperatureUnits'
    | 'currentHeatingCooling' | 'targetHeatingCooling'
    | 'currentRelativeHumidity' | 'targetRelativeHumidity'
    | 'currentDoorState' | 'targetDoorState'
    | 'lockMechanismCurrentState' | 'lockMechanismTargetState'
    | 'motionDetected' | 'occupancyDetected' | 'leakDetected' | 'contactState'
    | 'currentLightLevel' | 'currentAirQuality'
    | 'batteryLevel' | 'chargingState' | 'statusLowBattery'
    | 'identify' | 'name' | 'hardwareVersion' | 'softwareVersion' | 'version'
    | 'currentPosition' | 'targetPosition' | 'positionState' | 'obstructionDetected'
    | 'rotationDirection' | 'rotationSpeed'
    | 'airParticulateDensity' | 'airParticulateSize'
    | 'carbonDioxideDetected' | 'carbonDioxideLevel' | 'carbonDioxidePeakLevel'
    | 'carbonMonoxideDetected' | 'carbonMonoxideLevel' | 'carbonMonoxidePeakLevel'
    | 'smokeDetected' | 'statusActive' | 'statusFault' | 'statusJammed' | 'statusTampered'
    | 'outputState' | 'inputEvent' | 'outletInUse'
    | 'mute' | 'volume'
    | 'ozoneDensity' | 'nitrogenDioxideDensity' | 'sulphurDioxideDensity'
    | 'pm25Density' | 'pm10Density' | 'volatileOrganicCompoundDensity'
    | 'filterChangeIndication' | 'filterLifeLevel' | 'filterResetChangeIndication'
    | (string & {})

  type HMCharacteristicProperty = 'readable' | 'writable' | 'supportsEvent' | 'hidden' | (string & {})

  /**
   * Characteristic value shape. Currently scalar; future versions may extend
   * to include `Data` or structured objects (forward-compatible).
   */
  type HMCharacteristicValue = number | boolean | string

  type HMActionSetType = 'userDefined' | 'wakeUp' | 'sleep' | 'homeArrival' | 'homeDeparture' | 'triggerOwned' | (string & {})

  /**
   * Format & range metadata for a characteristic. Use this to validate values
   * client-side before calling `writeValue`.
   */
  interface HMCharacteristicMetadata {
    format:
    | 'bool' | 'int' | 'float' | 'string' | 'tlv8' | 'data' | 'array' | 'dictionary'
    | 'uint8' | 'uint16' | 'uint32' | 'uint64' | (string & {})
    units?:
    | 'celsius' | 'fahrenheit' | 'percentage' | 'arcdegree' | 'seconds'
    | 'lux' | 'partsPerMillion' | 'microgramsPerCubicMeter' | (string & {})
    minimumValue?: number
    maximumValue?: number
    stepValue?: number
    maxLength?: number
    validValues?: number[]
    manufacturerDescription?: string
  }

  interface HMCharacteristicWriteAction {
    characteristicUUID: string
    serviceUUID: string | null
    accessoryUUID: string | null
    targetValue: HMCharacteristicValue
  }

  /**
   * Top-level HomeKit entry.
   *
   * Authorization is handled transparently: any call (homes / addHome /
   * removeHome) lazily triggers the system HomeKit permission prompt the
   * first time it is invoked. Once the user grants access, subsequent
   * calls proceed normally; if access is denied or restricted, the call
   * rejects with an "HomeKit access is not authorized" error.
   *
   * Scripts therefore do not need to check or request authorization
   * manually — just call the API, and handle the rejection if the user
   * has disabled HomeKit access in Settings.
   */
  class HMHomeManager {
    static readonly homes: Promise<HMHome[]>
    static addHome(name: string): Promise<HMHome>
    static removeHome(home: HMHome): Promise<void>

    static onHomesChanged: ((homes: HMHome[]) => void) | null
  }

  /**
   * A HomeKit home — the top-level container for rooms, accessories, scenes,
   * and zones.
   */
  class HMHome {
    readonly uuid: string
    readonly name: string
    readonly isPrimary: boolean

    readonly rooms: HMRoom[]
    readonly accessories: HMAccessory[]
    readonly actionSets: HMActionSet[]
    readonly zones: HMZone[]
    readonly serviceGroups: HMServiceGroup[]
    readonly currentUser: HMUser

    rename(name: string): Promise<void>

    /** Virtual "default" room that contains accessories without a custom room. */
    roomForEntireHome(): HMRoom
    addRoom(name: string): Promise<HMRoom>
    removeRoom(room: HMRoom): Promise<void>

    /**
     * Triggers the system Add-Accessory UI (uses `HMAccessorySetupManager`
     * on iOS 15.4+); resolves to the home's full accessory list afterward.
     */
    addAndSetupAccessories(): Promise<HMAccessory[]>
    removeAccessory(accessory: HMAccessory): Promise<void>
    assignAccessoryToRoom(accessory: HMAccessory, room: HMRoom): Promise<void>

    addZone(name: string): Promise<HMZone>
    removeZone(zone: HMZone): Promise<void>

    executeActionSet(set: HMActionSet): Promise<void>
    addUserActionSet(name: string): Promise<HMActionSet>
    removeActionSet(set: HMActionSet): Promise<void>
    /** System-defined action sets (wake-up, sleep, arrival, departure). Read-only. */
    builtinActionSets(): {
      wakeUp: HMActionSet | null
      sleep: HMActionSet | null
      homeArrival: HMActionSet | null
      homeDeparture: HMActionSet | null
    }

    onAccessoriesChanged: ((accessories: HMAccessory[]) => void) | null
    onRoomsChanged: ((rooms: HMRoom[]) => void) | null
    onActionSetsChanged: ((sets: HMActionSet[]) => void) | null
    onNameChanged: ((name: string) => void) | null
  }

  class HMRoom {
    readonly uuid: string
    readonly name: string
    readonly accessories: HMAccessory[]
    rename(name: string): Promise<void>
  }

  class HMZone {
    readonly uuid: string
    readonly name: string
    readonly rooms: HMRoom[]
    rename(name: string): Promise<void>
    addRoom(room: HMRoom): Promise<void>
    removeRoom(room: HMRoom): Promise<void>
  }

  class HMAccessory {
    readonly uuid: string
    readonly name: string
    readonly room: HMRoom | null
    readonly category: HMAccessoryCategory
    readonly manufacturer: string | null
    readonly model: string | null
    readonly firmwareVersion: string | null
    readonly isReachable: boolean
    readonly isBlocked: boolean
    readonly isBridged: boolean
    readonly bridgedAccessoryUUIDs: string[] | null
    readonly services: HMService[]

    rename(name: string): Promise<void>
    /** Sends an identify request to the accessory (e.g. blink). */
    identify(): Promise<void>

    onReachabilityChanged: ((isReachable: boolean) => void) | null
    onNameChanged: ((name: string) => void) | null
    onServicesChanged: ((services: HMService[]) => void) | null
    onFirmwareVersionChanged: ((version: string | null) => void) | null
  }

  class HMService {
    readonly uuid: string
    readonly name: string
    readonly serviceType: HMServiceType
    readonly accessoryUUID: string
    readonly isPrimaryService: boolean
    readonly isUserInteractive: boolean
    readonly characteristics: HMCharacteristic[]
    readonly linkedServices: HMService[] | null
    readonly associatedServiceType: HMServiceType | null

    rename(name: string): Promise<void>
    updateAssociatedServiceType(type: HMServiceType | null): Promise<void>
  }

  class HMCharacteristic {
    readonly uuid: string
    readonly serviceUUID: string
    readonly characteristicType: HMCharacteristicType
    readonly properties: HMCharacteristicProperty[]
    readonly metadata: HMCharacteristicMetadata | null
    /** Last cached value (from a previous readValue / notification). */
    readonly value: HMCharacteristicValue | null

    /** Reads the live value from the accessory. */
    readValue(): Promise<HMCharacteristicValue>
    /** Writes a value; coerced and range-checked against `metadata`. */
    writeValue(value: HMCharacteristicValue): Promise<void>

    /**
     * Subscribe to value-change notifications. The handler is invoked on
     * every characteristic update until `unsubscribe()` is called.
     * Note: HomeKit notification delivery is best-effort.
     */
    subscribe(handler: (error: Error | null, value: HMCharacteristicValue | null) => void): Promise<void>
    unsubscribe(): Promise<void>
  }

  class HMActionSet {
    readonly uuid: string
    readonly name: string
    readonly type: HMActionSetType
    readonly isExecuting: boolean
    readonly lastExecutionDate: Date | null
    /** Read-only snapshot of characteristic write actions in this set. */
    readonly actions: HMCharacteristicWriteAction[]
    rename(name: string): Promise<void>
    addCharacteristicAction(characteristic: HMCharacteristic, value: HMCharacteristicValue): Promise<void>
    removeCharacteristicAction(characteristic: HMCharacteristic): Promise<void>
  }

  class HMServiceGroup {
    readonly uuid: string
    readonly name: string
    readonly services: HMService[]
  }

  class HMUser {
    readonly uuid: string
    readonly name: string
  }

  type SpotlightParameters = Record<string, any>

  /**
   * A Spotlight item. Every field except `id` and `title` maps 1:1 to a
   * `CSSearchableItemAttributeSet` property in Apple's Core Spotlight framework,
   * grouped below the same way Apple documents them.
   *
   * @see https://developer.apple.com/documentation/corespotlight/cssearchableitemattributeset
   */
  type SpotlightItem = {
    /**
     * Script-local identifier. Required and unique within the current script.
     * Returned as `Spotlight.current.id` when the item is tapped.
     */
    id: string
    /** Arbitrary data delivered to `spotlight.tsx` as `Spotlight.current.parameters`. */
    parameters?: SpotlightParameters

    // General

    /** Primary title shown in Spotlight results. Required. */
    title: string
    /** Localized display name. */
    displayName?: string
    /** Alternate names the item can also be found by. */
    alternateNames?: string[]
    /** Uniform Type Identifier used to choose the system icon, e.g. `"public.image"`. */
    contentType?: UTType
    /** URL of the underlying content (use a file URL for local content). */
    contentURL?: string
    /** Thumbnail image bytes. Takes priority over `thumbnailURL`. */
    thumbnailData?: Data
    /** Local file URL string pointing to a thumbnail image. */
    thumbnailURL?: string
    /** Extra keywords to match against. */
    keywords?: string[]
    /** Higher values rank the item higher in results. */
    rankingHint?: number
    /** Whether the item can be navigated to (uses `latitude`/`longitude`). */
    supportsNavigation?: boolean
    /** Whether the item can be called (uses `phoneNumbers`). */
    supportsPhoneCall?: boolean

    // Documents

    /** Long description shown under the title. */
    contentDescription?: string
    /** Subject of the content. */
    subject?: string
    /** Human-readable kind, e.g. "Note", "Invoice". */
    kind?: string
    /** Entity that created the content. */
    creator?: string
    /** Number of pages in the document. */
    pageCount?: number
    /** Size of the content in bytes. */
    fileSize?: number

    // Messaging

    /** Full searchable text body. Improves recall for free-text queries. */
    textContent?: string
    /** Author display names. */
    authorNames?: string[]
    /** Associated email addresses. */
    emailAddresses?: string[]
    /** Associated phone numbers. */
    phoneNumbers?: string[]

    // Media

    /** Free-form comment. */
    comment?: string
    /** Content creation date. Defaults to first index time when omitted. */
    contentCreationDate?: Date | string | number
    /** Content modification date. Defaults to last index time when omitted. */
    contentModificationDate?: Date | string | number
    /** Last used date. */
    lastUsedDate?: Date | string | number

    // Events

    /** Start date, for event-like items. */
    startDate?: Date | string | number
    /** End date, for event-like items. */
    endDate?: Date | string | number
    /** Due date, for task-like items. */
    dueDate?: Date | string | number
    /** Completion date, for task-like items. */
    completionDate?: Date | string | number
    /** Whether the event lasts all day. */
    allDay?: boolean

    // Places

    /** Latitude in degrees. */
    latitude?: number
    /** Longitude in degrees. */
    longitude?: number
    /** Altitude in meters. */
    altitude?: number
    /** Human-readable place name. */
    namedLocation?: string
    /** City of the place. */
    city?: string
    /** State or province of the place. */
    stateOrProvince?: string
    /** Country of the place. */
    country?: string
    /** Postal code of the place. */
    postalCode?: string
    /** Fully formatted address of the place. */
    fullyFormattedAddress?: string

    // Item-level

    /** When the item should be removed from the index. */
    expirationDate?: Date | string | number
  }

  type SpotlightCurrent = {
    id: string
    parameters: SpotlightParameters
  }

  type SpotlightIndexedItem = Omit<SpotlightItem, "thumbnailData" | "contentCreationDate" | "contentModificationDate"> & {
    scriptName: string
    uniqueIdentifier: string
    contentCreationDate: number
    contentModificationDate: number
  }

  const Spotlight: {
    /**
     * Spotlight launch context. This is non-null when the current script is
     * running from `spotlight.tsx` after a user taps a Spotlight result.
     */
    readonly current: SpotlightCurrent | null

    /**
     * Index or update one item for the current script.
     */
    index(item: SpotlightItem): Promise<void>

    /**
     * Index or update multiple items for the current script.
     */
    indexItems(items: SpotlightItem[]): Promise<void>

    /**
     * Delete one indexed item by its script-local id.
     */
    delete(id: string): Promise<void>

    /**
     * Delete indexed items by their script-local ids.
     */
    deleteItems(ids: string[]): Promise<void>

    /**
     * Delete all Spotlight items registered by the current script.
     */
    deleteAll(): Promise<void>

    /**
     * List Spotlight items registered by the current script.
     */
    getItems(): Promise<SpotlightIndexedItem[]>
  }
  /** Persistent HTTP(S) download queues. Available in main-app scripts (index, home_screen, and camera_control). */
  namespace DownloadManager {
    type Mode = 'background' | 'foreground'
    type State = 'waiting' | 'running' | 'retrying' | 'suspended' | 'verifying' | 'publishing' | 'canceled' | 'completed' | 'failed' | 'removed'
    type Algorithm = 'md5' | 'sha1' | 'sha256' | 'sha512'
    interface Checksum { algorithm: Algorithm; checksum: string }
    interface RetryPolicy {
      /** Total attempts, including the initial transfer. Default 3; range 1–20. */
      maxAttempts: number
      baseDelay: number
      maxDelay: number
      statusCodes: number[]
    }
    interface Configuration {
      mode: Mode
      /** Concurrent files, 1–6. Default 3. */
      maxConcurrentTasks: number
      /** Concurrent Range requests per file, 1–8. Foreground only; default 1. */
      maxConnectionsPerTask: number
      /** Bytes per range, 64 KiB–16 MiB. Default 1 MiB. */
      chunkSize: number
      /** Queue-wide average payload target; 0 disables limiting. Foreground only, requires a Range-capable server and stable validator. */
      bytesPerSecond: number
      timeoutIntervalForRequest: number
      /** Resource request timeout in seconds; foreground checks the remaining budget before each request. Background enforcement occurs when the app executes. */
      timeoutIntervalForResource: number
      allowsCellularAccess: boolean
      allowsExpensiveNetworkAccess: boolean
      allowsConstrainedNetworkAccess: boolean
      /** Progress callback interval in seconds, 0.1–10. Default 0.3. */
      progressInterval: number
      retry: RetryPolicy
    }
    type ConfigurationOptions = Partial<Omit<Configuration, 'retry'>> & { retry?: Partial<RetryPolicy> }
    interface Options {
      url: string
      /** Absolute local file path. Omit to use an app-managed persistent file. Existing files are never overwritten. */
      destination?: string
      /** Range, If-Range, Accept-Encoding, Host and Content-Length are managed internally. */
      headers?: Record<string, string>
      priority?: number
      checksum?: Checksum
      notifyOnFinished?: { success: string; failure: string }
    }
    interface Failure {
      code: string
      message: string
      statusCode?: number
      retryable: boolean
      retryAfter?: number
    }
    interface Progress {
      completedBytes: number
      totalBytes: number | null
      fractionCompleted: number | null
      bytesPerSecond: number
      estimatedTimeRemaining: number | null
    }
    interface Part {
      index: number
      lower: number
      upper: number
      completed: boolean
      digest?: string
    }
    interface TaskSnapshot {
      id: string
      url: string
      responseURL?: string
      responseStatus?: number
      responseHeaders: Record<string, string>
      destination: string
      filePath: string
      fileName: string
      mode: Mode
      state: State
      priority: number
      progress: Progress
      attempt: number
      canResume: boolean
      createdAt: number
      startedAt?: number
      endedAt?: number
      nextRetryAt?: number
      parts: Part[]
      validation: 'unknown' | 'correct' | 'incorrect'
      error: Failure | null
    }
    interface QueueSnapshot {
      identifier: string
      configuration: Configuration
      capabilities: {
        backgroundDownloads: boolean
        parallelRanges: boolean
        rateLimiting: boolean
        resourceTimeout: 'activeAttempt' | 'whenAppExecutes'
      }
      taskCount: number
      runningCount: number
      completedCount: number
      failedCount: number
      canRunImmediately: boolean
      completedBytes: number
      totalBytes: number | null
      bytesPerSecond: number
      estimatedTimeRemaining: number | null
    }
    interface BatchError { id: string; error: Failure }
    interface BatchDownloadResult { task: Task | null; error: Failure | null }
    interface Queue {
      readonly identifier: string
      onProgress: ((snapshot: QueueSnapshot) => void) | null
      onStateChange: ((snapshot: TaskSnapshot) => void) | null
      /** Delivered after the current work finishes; inspect failedCount/task states to distinguish success and failure. */
      onComplete: ((snapshot: QueueSnapshot) => void) | null
      download(options: Options): Promise<Task>
      /** Validates inputs first, then returns one ordered result per input; successful tasks survive operational failures of other inputs. */
      downloadMany(options: Options[]): Promise<BatchDownloadResult[]>
      getTasks(): Promise<Task[]>
      getTask(id: string): Promise<Task | null>
      getTaskByURL(url: string): Promise<Task | null>
      getSnapshot(): Promise<QueueSnapshot>
      /** Suspend active tasks before changing transport/network settings. */
      updateConfiguration(options: ConfigurationOptions): Promise<QueueSnapshot>
      resumeAll(): Promise<BatchError[]>
      suspendAll(): Promise<BatchError[]>
      cancelAll(): Promise<BatchError[]>
      removeAll(options: { deleteFile?: boolean }): Promise<BatchError[]>
      /** Each current task id exactly once. Priority precedes this order. Running tasks are not interrupted. */
      reorder(ids: string[]): Promise<void>
      getCacheInfo(): Promise<{ bytes: number; taskCount: number }>
      /** Removes terminal tasks' internal transfer files; preserves metadata and published outputs. Unfinished tasks must first be canceled/removed. */
      clearCache(): Promise<void>
      /** Detaches this handle and its callbacks. Accepted native downloads remain managed. */
      dispose(): void
    }
    interface Task {
      readonly id: string
      onProgress: ((progress: Progress) => void) | null
      onStateChange: ((snapshot: TaskSnapshot) => void) | null
      onComplete: ((error: Failure | null, snapshot: TaskSnapshot) => void) | null
      getSnapshot(): Promise<TaskSnapshot>
      resume(): Promise<void>
      suspend(): Promise<void>
      cancel(): Promise<void>
      /** Discards partial data and starts over; completed output must first be explicitly removed. */
      restart(): Promise<void>
      remove(options: { deleteFile?: boolean }): Promise<void>
      setPriority(priority: number): Promise<void>
      /** Only for suspended/failed/canceled tasks; changing headers discards partial data. */
      updateHeaders(headers: Record<string, string>): Promise<void>
      validateFile(checksum: Checksum): Promise<boolean>
      /** Reads terminal state immediately or waits through retries and pause/resume. Returns the published absolute file path. */
      waitUntilFinished(): Promise<string>
    }
    /** Reopens the script-local persistent queue. Existing options must agree; use updateConfiguration to change them. At most 64 distinct queues can be open per app process across scripts. */
    function open(options: ConfigurationOptions & { identifier: string }): Promise<Queue>
  }

}

export { }

/** Plain TCP connections with length-prefixed XML/binary plist messages. Available in App scripts; no import is needed. */
declare global {
namespace DeviceServices {
  type PlistValue = string | number | boolean | Date | Uint8Array | PlistValue[] | { [key: string]: PlistValue }
  interface ConnectionOptions {
    host: string
    port: number
    /** Connection deadline in milliseconds, 1–300000; default 30000. Plain TCP only. */
    timeout?: number
    /** Maximum plist frame size, 1024–8388608; default 1048576 bytes. */
    maximumFrameBytes?: number
  }
  interface MessageOptions { timeout?: number }
  interface Connection {
    writePlist(value: PlistValue, options?: MessageOptions & { format?: "binary" | "xml" }): Promise<void>
    /** Returns null only for EOF before the next message header. */
    readPlist(options?: MessageOptions): Promise<PlistValue | null>
    close(): Promise<void>
  }
  function connect(options: ConnectionOptions): Promise<Connection>
}
}
