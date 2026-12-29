// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
export class IsolationGateway {
  #backend;
  constructor({backend}={}){if(backend!==undefined&&typeof backend?.execute!=='function')throw new TypeError('Invalid isolation backend');this.#backend=backend;}
  async execute(request){if(!this.#backend)throw new Error('Isolation backend unavailable');if(!request||typeof request!=='object'||Array.isArray(request))throw new TypeError('Invalid isolation request');request.signal?.throwIfAborted();return this.#backend.execute(request);}
  diagnostics(){return {backendConfigured:!!this.#backend,isolationVerified:false};}
}
