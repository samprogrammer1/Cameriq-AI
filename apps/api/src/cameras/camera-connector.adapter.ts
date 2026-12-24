import { Injectable } from '@nestjs/common';
import * as dgram from 'dgram';
import * as net from 'net';

export interface ConnectionTestResult {
  reachable: boolean;
  latencyMs: number | null;
  message: string;
}

export interface DiscoveredOnvifDevice {
  address: string;
  xaddrs: string[];
  scopes: string[];
}

export interface CameraConnectorAdapter {
  testConnection(url: string, timeoutMs?: number): Promise<ConnectionTestResult>;
}

@Injectable()
export class RtspConnectorAdapter implements CameraConnectorAdapter {
  async testConnection(rawUrl: string, timeoutMs = 4000): Promise<ConnectionTestResult> {
    const parsed = new URL(rawUrl);
    const defaultPort = parsed.protocol === 'https:' ? 443 : parsed.protocol === 'http:' ? 80 : 554;
    const port = parsed.port ? Number(parsed.port) : defaultPort;
    const host = parsed.hostname.replace(/^\[|\]$/g, '');

    const started = Date.now();

    return new Promise((resolve) => {
      const socket = new net.Socket();
      let settled = false;

      const finish = (reachable: boolean, message: string) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        resolve({
          reachable,
          latencyMs: reachable ? Date.now() - started : null,
          message,
        });
      };

      socket.setTimeout(timeoutMs);
      socket.once('connect', () => finish(true, `TCP connection succeeded on ${host}:${port}`));
      socket.once('timeout', () => finish(false, `Connection timed out after ${timeoutMs}ms`));
      socket.once('error', (err) => finish(false, `Connection failed: ${err.message}`));

      socket.connect(port, host);
    });
  }
}

@Injectable()
export class OnvifDiscoveryAdapter {
  async discover(timeoutMs = 2500): Promise<DiscoveredOnvifDevice[]> {
    const probeXml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<e:Envelope xmlns:e="http://www.w3.org/2003/05/soap-envelope"',
      ' xmlns:w="http://schemas.xmlsoap.org/ws/2004/08/addressing"',
      ' xmlns:d="http://schemas.xmlsoap.org/ws/2005/04/discovery"',
      ' xmlns:dn="http://www.onvif.org/ver10/network/wsdl">',
      '<e:Header>',
      `<w:MessageID>uuid:${Date.now()}-cameriq</w:MessageID>`,
      '<w:To e:mustUnderstand="true">urn:schemas-xmlsoap-org:ws:2005:04:discovery</w:To>',
      '<w:Action a:mustUnderstand="true" xmlns:a="http://schemas.xmlsoap.org/ws/2004/08/addressing">http://schemas.xmlsoap.org/ws/2005/04/discovery/Probe</w:Action>',
      '</e:Header>',
      '<e:Body><d:Probe><d:Types>dn:NetworkVideoTransmitter</d:Types></d:Probe></e:Body>',
      '</e:Envelope>',
    ].join('');

    return new Promise((resolve) => {
      const devices = new Map<string, DiscoveredOnvifDevice>();
      const socket = dgram.createSocket('udp4');

      const timer = setTimeout(() => {
        socket.close();
        resolve(Array.from(devices.values()));
      }, timeoutMs);

      socket.on('error', () => {
        clearTimeout(timer);
        socket.close();
        resolve([]);
      });

      socket.on('message', (msg, rinfo) => {
        const text = msg.toString('utf8');
        const xaddrsMatch = text.match(/<[^:>]*:XAddrs>([^<]+)<\/[^:>]*:XAddrs>/i);
        const scopesMatch = text.match(/<[^:>]*:Scopes>([^<]+)<\/[^:>]*:Scopes>/i);
        devices.set(rinfo.address, {
          address: rinfo.address,
          xaddrs: xaddrsMatch ? xaddrsMatch[1].trim().split(/\s+/) : [],
          scopes: scopesMatch ? scopesMatch[1].trim().split(/\s+/) : [],
        });
      });

      socket.bind(0, () => {
        const buffer = Buffer.from(probeXml, 'utf8');
        socket.send(buffer, 0, buffer.length, 3702, '239.255.255.250');
      });
    });
  }
}
