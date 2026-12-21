# Badlists.txt - URLhaus Info as of 12/21/2026 - Which Filter URLs Are Blocked & Allowed

#### Important Note 

In the current [official build of uBlock Origin](https://github.com/gorhill/ublock), if users *do* try to manually import (on the bottom of the "Filter lists" tab) any of the URLhaus badlisted filters below, [they don't currently get any kind of note or message](https://github.com/uBlockOrigin/uBlock-issues/issues/4259) saying that the filters have been badlisted. Instead it will show `0 used out of 0`, and if the user clicks the "eye" 👁 icon to open the list, it lists all >200,000 filters as being downloaded (if using the [URLhaus Lite](https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-vivaldi-online.txt) filter for example)... but uBlock does not actually compile the list and make any use of it.

----------
 

## *Badlisted in uBlock* - "Versions of 'Malicious URL Blocklist' causing breakage due to excessive size"
```
https://curbengh.github.io/malware-filter/urlhaus-filter-ag-online.txt  
https://curbengh.github.io/malware-filter/urlhaus-filter-ag.txt  
https://curbengh.github.io/malware-filter/urlhaus-filter-online.txt  
https://curbengh.github.io/malware-filter/urlhaus-filter-vivaldi-online.txt  
https://curbengh.github.io/malware-filter/urlhaus-filter-vivaldi.txt  
https://curbengh.github.io/malware-filter/urlhaus-filter.txt  
https://curbengh.github.io/urlhaus-filter/urlhaus-filter-ag-online.txt  
https://curbengh.github.io/urlhaus-filter/urlhaus-filter-ag.txt  
https://curbengh.github.io/urlhaus-filter/urlhaus-filter-online.txt  
https://curbengh.github.io/urlhaus-filter/urlhaus-filter-vivaldi-online.txt  
https://curbengh.github.io/urlhaus-filter/urlhaus-filter-vivaldi.txt  
https://curbengh.github.io/urlhaus-filter/urlhaus-filter.txt  
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-ag-online.txt  
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-ag.txt  
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-online.txt  
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-vivaldi-online.txt  
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-vivaldi.txt  
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter.txt  
https://malware-filter.gitlab.io/urlhaus-filter/urlhaus-filter-ag-online.txt  
https://malware-filter.gitlab.io/urlhaus-filter/urlhaus-filter-ag.txt  
https://malware-filter.gitlab.io/urlhaus-filter/urlhaus-filter-online.txt  
https://malware-filter.gitlab.io/urlhaus-filter/urlhaus-filter-vivaldi-online.txt  
https://malware-filter.gitlab.io/urlhaus-filter/urlhaus-filter-vivaldi.txt  
https://malware-filter.gitlab.io/urlhaus-filter/urlhaus-filter.txt  
https://malware-filter.pages.dev/urlhaus-filter-ag-online.txt  
https://malware-filter.pages.dev/urlhaus-filter-ag.txt  
https://malware-filter.pages.dev/urlhaus-filter-online.txt  
https://malware-filter.pages.dev/urlhaus-filter-vivaldi-online.txt  
https://malware-filter.pages.dev/urlhaus-filter-vivaldi.txt  
https://malware-filter.pages.dev/urlhaus-filter.txt  
https://urlhaus-filter.pages.dev/urlhaus-filter-ag-online.txt  
https://urlhaus-filter.pages.dev/urlhaus-filter-ag.txt  
https://urlhaus-filter.pages.dev/urlhaus-filter-online.txt  
https://urlhaus-filter.pages.dev/urlhaus-filter-vivaldi-online.txt  
https://urlhaus-filter.pages.dev/urlhaus-filter-vivaldi.txt  
https://urlhaus-filter.pages.dev/urlhaus-filter.txt 
```
----------
 

## *Allowed in uBlock* - AdGuard Home / Pi-hole (`||domain^` syntax) [12 URLs]
```
https://curbengh.github.io/malware-filter/urlhaus-filter-agh-online.txt
https://curbengh.github.io/malware-filter/urlhaus-filter-agh.txt
https://curbengh.github.io/urlhaus-filter/urlhaus-filter-agh-online.txt
https://curbengh.github.io/urlhaus-filter/urlhaus-filter-agh.txt
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-agh-online.txt
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-agh.txt
https://malware-filter.gitlab.io/urlhaus-filter/urlhaus-filter-agh-online.txt
https://malware-filter.gitlab.io/urlhaus-filter/urlhaus-filter-agh.txt
https://malware-filter.pages.dev/urlhaus-filter-agh-online.txt
https://malware-filter.pages.dev/urlhaus-filter-agh.txt
https://urlhaus-filter.pages.dev/urlhaus-filter-agh-online.txt
https://urlhaus-filter.pages.dev/urlhaus-filter-agh.txt
```
 

## *Allowed in uBlock* - Hosts (`0.0.0.0 domain` syntax) [12 URLs]
```
https://curbengh.github.io/malware-filter/urlhaus-filter-hosts-online.txt
https://curbengh.github.io/malware-filter/urlhaus-filter-hosts.txt
https://curbengh.github.io/urlhaus-filter/urlhaus-filter-hosts-online.txt
https://curbengh.github.io/urlhaus-filter/urlhaus-filter-hosts.txt
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-hosts-online.txt
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-hosts.txt
https://malware-filter.gitlab.io/urlhaus-filter/urlhaus-filter-hosts-online.txt
https://malware-filter.gitlab.io/urlhaus-filter/urlhaus-filter-hosts.txt
https://malware-filter.pages.dev/urlhaus-filter-hosts-online.txt
https://malware-filter.pages.dev/urlhaus-filter-hosts.txt
https://urlhaus-filter.pages.dev/urlhaus-filter-hosts-online.txt
https://urlhaus-filter.pages.dev/urlhaus-filter-hosts.txt
```
 

## *Allowed in uBlock* - Wildcard / blocky (`*.domain` syntax) [12 URLs]
```
https://curbengh.github.io/malware-filter/urlhaus-filter-wildcard-online.txt
https://curbengh.github.io/malware-filter/urlhaus-filter-wildcard.txt
https://curbengh.github.io/phishing-filter/urlhaus-filter-wildcard-online.txt
https://curbengh.github.io/phishing-filter/urlhaus-filter-wildcard.txt
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-wildcard-online.txt
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-wildcard.txt
https://malware-filter.gitlab.io/phishing-filter/urlhaus-filter-wildcard-online.txt
https://malware-filter.gitlab.io/phishing-filter/urlhaus-filter-wildcard.txt
https://malware-filter.pages.dev/urlhaus-filter-wildcard-online.txt
https://malware-filter.pages.dev/urlhaus-filter-wildcard.txt
https://phishing-filter.pages.dev/urlhaus-filter-wildcard-online.txt
https://phishing-filter.pages.dev/urlhaus-filter-wildcard.txt
```
 

## *Allowed in uBlock* - BIND zone [12 URLs]
```
https://curbengh.github.io/malware-filter/urlhaus-filter-bind-online.conf
https://curbengh.github.io/malware-filter/urlhaus-filter-bind.conf
https://curbengh.github.io/urlhaus-filter/urlhaus-filter-bind-online.conf
https://curbengh.github.io/urlhaus-filter/urlhaus-filter-bind.conf
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-bind-online.conf
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-bind.conf
https://malware-filter.gitlab.io/urlhaus-filter/urlhaus-filter-bind-online.conf
https://malware-filter.gitlab.io/urlhaus-filter/urlhaus-filter-bind.conf
https://malware-filter.pages.dev/urlhaus-filter-bind-online.conf
https://malware-filter.pages.dev/urlhaus-filter-bind.conf
https://urlhaus-filter.pages.dev/urlhaus-filter-bind-online.conf
https://urlhaus-filter.pages.dev/urlhaus-filter-bind.conf
```
 

## *Allowed in uBlock* - BIND RPZ [12 URLs]
```
https://curbengh.github.io/malware-filter/urlhaus-filter-rpz-online.conf
https://curbengh.github.io/malware-filter/urlhaus-filter-rpz.conf
https://curbengh.github.io/urlhaus-filter/urlhaus-filter-rpz-online.conf
https://curbengh.github.io/urlhaus-filter/urlhaus-filter-rpz.conf
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-rpz-online.conf
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-rpz.conf
https://malware-filter.gitlab.io/urlhaus-filter/urlhaus-filter-rpz-online.conf
https://malware-filter.gitlab.io/urlhaus-filter/urlhaus-filter-rpz.conf
https://malware-filter.pages.dev/urlhaus-filter-rpz-online.conf
https://malware-filter.pages.dev/urlhaus-filter-rpz.conf
https://urlhaus-filter.pages.dev/urlhaus-filter-rpz-online.conf
https://urlhaus-filter.pages.dev/urlhaus-filter-rpz.conf
```
 

## *Allowed in uBlock* - Dnsmasq [12 URLs]
```
https://curbengh.github.io/malware-filter/urlhaus-filter-dnsmasq-online.conf
https://curbengh.github.io/malware-filter/urlhaus-filter-dnsmasq.conf
https://curbengh.github.io/urlhaus-filter/urlhaus-filter-dnsmasq-online.conf
https://curbengh.github.io/urlhaus-filter/urlhaus-filter-dnsmasq.conf
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-dnsmasq-online.conf
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-dnsmasq.conf
https://malware-filter.gitlab.io/urlhaus-filter/urlhaus-filter-dnsmasq-online.conf
https://malware-filter.gitlab.io/urlhaus-filter/urlhaus-filter-dnsmasq.conf
https://malware-filter.pages.dev/urlhaus-filter-dnsmasq-online.conf
https://malware-filter.pages.dev/urlhaus-filter-dnsmasq.conf
https://urlhaus-filter.pages.dev/urlhaus-filter-dnsmasq-online.conf
https://urlhaus-filter.pages.dev/urlhaus-filter-dnsmasq.conf
```
 

## *Allowed in uBlock* - dnscrypt-proxy (blocked names) [12 URLs]
```
https://curbengh.github.io/malware-filter/urlhaus-filter-dnscrypt-blocked-names-online.txt
https://curbengh.github.io/malware-filter/urlhaus-filter-dnscrypt-blocked-names.txt
https://curbengh.github.io/urlhaus-filter/urlhaus-filter-dnscrypt-blocked-names-online.txt
https://curbengh.github.io/urlhaus-filter/urlhaus-filter-dnscrypt-blocked-names.txt
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-dnscrypt-blocked-names-online.txt
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-dnscrypt-blocked-names.txt
https://malware-filter.gitlab.io/urlhaus-filter/urlhaus-filter-dnscrypt-blocked-names-online.txt
https://malware-filter.gitlab.io/urlhaus-filter/urlhaus-filter-dnscrypt-blocked-names.txt
https://malware-filter.pages.dev/urlhaus-filter-dnscrypt-blocked-names-online.txt
https://malware-filter.pages.dev/urlhaus-filter-dnscrypt-blocked-names.txt
https://urlhaus-filter.pages.dev/urlhaus-filter-dnscrypt-blocked-names-online.txt
https://urlhaus-filter.pages.dev/urlhaus-filter-dnscrypt-blocked-names.txt
```
 

## *Allowed in uBlock* - dnscrypt-proxy (blocked IPs) [12 URLs]
```
https://curbengh.github.io/malware-filter/urlhaus-filter-dnscrypt-blocked-ips-online.txt
https://curbengh.github.io/malware-filter/urlhaus-filter-dnscrypt-blocked-ips.txt
https://curbengh.github.io/urlhaus-filter/urlhaus-filter-dnscrypt-blocked-ips-online.txt
https://curbengh.github.io/urlhaus-filter/urlhaus-filter-dnscrypt-blocked-ips.txt
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-dnscrypt-blocked-ips-online.txt
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-dnscrypt-blocked-ips.txt
https://malware-filter.gitlab.io/urlhaus-filter/urlhaus-filter-dnscrypt-blocked-ips-online.txt
https://malware-filter.gitlab.io/urlhaus-filter/urlhaus-filter-dnscrypt-blocked-ips.txt
https://malware-filter.pages.dev/urlhaus-filter-dnscrypt-blocked-ips-online.txt
https://malware-filter.pages.dev/urlhaus-filter-dnscrypt-blocked-ips.txt
https://urlhaus-filter.pages.dev/urlhaus-filter-dnscrypt-blocked-ips-online.txt
https://urlhaus-filter.pages.dev/urlhaus-filter-dnscrypt-blocked-ips.txt
```
 

## *Allowed in uBlock* - Snort2 [6 URLs]
```
https://curbengh.github.io/malware-filter/urlhaus-filter-snort2-online.rules
https://curbengh.github.io/urlhaus-filter/urlhaus-filter-snort2-online.rules
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-snort2-online.rules
https://malware-filter.gitlab.io/urlhaus-filter/urlhaus-filter-snort2-online.rules
https://malware-filter.pages.dev/urlhaus-filter-snort2-online.rules
https://urlhaus-filter.pages.dev/urlhaus-filter-snort2-online.rules
```
 

## *Allowed in uBlock* - Snort3 [6 URLs]
```
https://curbengh.github.io/malware-filter/urlhaus-filter-snort3-online.rules
https://curbengh.github.io/urlhaus-filter/urlhaus-filter-snort3-online.rules
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-snort3-online.rules
https://malware-filter.gitlab.io/urlhaus-filter/urlhaus-filter-snort3-online.rules
https://malware-filter.pages.dev/urlhaus-filter-snort3-online.rules
https://urlhaus-filter.pages.dev/urlhaus-filter-snort3-online.rules
```
 

## *Allowed in uBlock* - Suricata [6 URLs]
```
https://curbengh.github.io/malware-filter/urlhaus-filter-suricata-online.rules
https://curbengh.github.io/urlhaus-filter/urlhaus-filter-suricata-online.rules
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-suricata-online.rules
https://malware-filter.gitlab.io/urlhaus-filter/urlhaus-filter-suricata-online.rules
https://malware-filter.pages.dev/urlhaus-filter-suricata-online.rules
https://urlhaus-filter.pages.dev/urlhaus-filter-suricata-online.rules
```
 

## *Allowed in uBlock* - Suricata SNI [6 URLs]
```
https://curbengh.github.io/malware-filter/urlhaus-filter-suricata-sni-online.rules
https://curbengh.github.io/urlhaus-filter/urlhaus-filter-suricata-sni-online.rules
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-suricata-sni-online.rules
https://malware-filter.gitlab.io/urlhaus-filter/urlhaus-filter-suricata-sni-online.rules
https://malware-filter.pages.dev/urlhaus-filter-suricata-sni-online.rules
https://urlhaus-filter.pages.dev/urlhaus-filter-suricata-sni-online.rules
```
 

## *Allowed in uBlock* - Splunk [6 URLs]
```
https://curbengh.github.io/malware-filter/urlhaus-filter-splunk-online.csv
https://curbengh.github.io/urlhaus-filter/urlhaus-filter-splunk-online.csv
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-splunk-online.csv
https://malware-filter.gitlab.io/urlhaus-filter/urlhaus-filter-splunk-online.csv
https://malware-filter.pages.dev/urlhaus-filter-splunk-online.csv
https://urlhaus-filter.pages.dev/urlhaus-filter-splunk-online.csv
```
 

## *Allowed in uBlock* - Internet Explorer TPL [6 URLs]
```
https://curbengh.github.io/malware-filter/urlhaus-filter.tpl
https://curbengh.github.io/urlhaus-filter/urlhaus-filter.tpl
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter.tpl
https://malware-filter.gitlab.io/urlhaus-filter/urlhaus-filter.tpl
https://malware-filter.pages.dev/urlhaus-filter.tpl
https://urlhaus-filter.pages.dev/urlhaus-filter.tpl
```
 

## *Allowed in uBlock* - Compressed variants (gitlab.io only) [3 URLs]
```
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter.txt.gz
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter.txt.br
https://malware-filter.gitlab.io/malware-filter/urlhaus-filter.txt.zst
```
