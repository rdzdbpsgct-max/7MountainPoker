// One ordered link between two isolated Playwright contexts. Only the PeerJS
// transport is simulated. Both pages run the production pairing and command code.
class Link {
  constructor(peer) {
    this.peer = peer;
    this.open = true;
  }
  on(event, handler) {
    window.addEventListener('peer:' + event, e => handler(e.detail));
  }
  send(data) {
    return window.relay('data', data);
  }
  close() {
    this.open = false;
  }
}

export default class Peer {
  constructor(id = 'phone') {
    this.id = id;
  }
  on(event, handler) {
    if (event === 'open') queueMicrotask(() => handler(this.id));
    if (event === 'connection') window.addEventListener('peer:connect', e => handler(new Link(e.detail)));
  }
  connect(host) {
    const channel = new Link(host);
    window.relay('connect', this.id);
    return channel;
  }
  destroy() {}
}
