(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-TOKEN-ID u101)
(define-constant ERR-INVALID-METADATA u102)
(define-constant ERR-INVALID-ACTION-TYPE u103)
(define-constant ERR-INVALID-LEVEL u104)
(define-constant ERR-INVALID-ISSUER u105)
(define-constant ERR-TOKEN-ALREADY-EXISTS u106)
(define-constant ERR-TOKEN-NOT-FOUND u107)
(define-constant ERR-INVALID-TIMESTAMP u108)
(define-constant ERR-AUTHORITY-NOT-VERIFIED u109)
(define-constant ERR-INVALID-DESCRIPTION u110)
(define-constant ERR-INVALID-IMAGE-URI u111)
(define-constant ERR-TRANSFER-NOT-ALLOWED u112)
(define-constant ERR-INVALID-UPDATE-PARAM u113)
(define-constant ERR-MAX-TOKENS-EXCEEDED u114)
(define-constant ERR-INVALID-STATUS u115)
(define-constant ERR-INVALID-EXPIRY u116)
(define-constant ERR-INVALID-CATEGORY u117)
(define-constant ERR-INVALID-LOCATION u118)
(define-constant ERR-INVALID-VERIFIER u119)
(define-constant ERR-INVALID-OWNER u120)
(define-constant ERR-INVALID-SOULBOUND u121)
(define-constant ERR-INVALID-UPGRADE u122)
(define-constant ERR-INVALID-BURN u123)
(define-constant ERR-INVALID-MINT-FEE u124)
(define-constant ERR-INVALID-ROYALTY u125)

(define-data-var next-token-id uint u0)
(define-data-var max-tokens uint u100000)
(define-data-var mint-fee uint u500)
(define-data-var authority-contract (optional principal) none)
(define-data-var soulbound-enabled bool true)
(define-data-var royalty-rate uint u5)

(define-map tokens
  uint
  { owner: principal }
)

(define-map token-metadata
  uint
  {
    action-type: (string-utf8 50),
    level: uint,
    issue-date: uint,
    issuer: principal,
    description: (string-utf8 200),
    image-uri: (string-ascii 256),
    status: bool,
    expiry: (optional uint),
    category: (string-utf8 50),
    location: (optional (string-utf8 100)),
    verifier: (optional principal),
    soulbound: bool
  }
)

(define-map token-updates
  uint
  {
    update-level: uint,
    update-description: (string-utf8 200),
    update-timestamp: uint,
    updater: principal
  }
)

(define-read-only (get-token-owner (id uint))
  (map-get? tokens id)
)

(define-read-only (get-token-metadata (id uint))
  (map-get? token-metadata id)
)

(define-read-only (get-token-updates (id uint))
  (map-get? token-updates id)
)

(define-read-only (is-token-minted (id uint))
  (is-some (map-get? tokens id))
)

(define-private (validate-action-type (action (string-utf8 50)))
  (if (and (> (len action) u0) (<= (len action) u50))
      (ok true)
      (err ERR-INVALID-ACTION-TYPE))
)

(define-private (validate-level (lvl uint))
  (if (and (>= lvl u1) (<= lvl u10))
      (ok true)
      (err ERR-INVALID-LEVEL))
)

(define-private (validate-issuer (iss principal))
  (if (not (is-eq iss tx-sender))
      (ok true)
      (err ERR-INVALID-ISSUER))
)

(define-private (validate-description (desc (string-utf8 200)))
  (if (<= (len desc) u200)
      (ok true)
      (err ERR-INVALID-DESCRIPTION))
)

(define-private (validate-image-uri (uri (string-ascii 256)))
  (if (<= (len uri) u256)
      (ok true)
      (err ERR-INVALID-IMAGE-URI))
)

(define-private (validate-timestamp (ts uint))
  (if (>= ts block-height)
      (ok true)
      (err ERR-INVALID-TIMESTAMP))
)

(define-private (validate-status (stat bool))
  (ok true)
)

(define-private (validate-expiry (exp (optional uint)))
  (match exp e (if (> e block-height) (ok true) (err ERR-INVALID-EXPIRY)) (ok true))
)

(define-private (validate-category (cat (string-utf8 50)))
  (if (or (is-eq cat "voting") (is-eq cat "volunteering") (is-eq cat "activism"))
      (ok true)
      (err ERR-INVALID-CATEGORY))
)

(define-private (validate-location (loc (optional (string-utf8 100))))
  (match loc l (if (<= (len l) u100) (ok true) (err ERR-INVALID-LOCATION)) (ok true))
)

(define-private (validate-verifier (ver (optional principal)))
  (ok true)
)

(define-private (validate-soulbound (sb bool))
  (ok true)
)

(define-private (validate-principal (p principal))
  (if (not (is-eq p 'SP000000000000000000002Q6VF78))
      (ok true)
      (err ERR-NOT-AUTHORIZED))
)

(define-public (set-authority-contract (contract-principal principal))
  (begin
    (try! (validate-principal contract-principal))
    (asserts! (is-none (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set authority-contract (some contract-principal))
    (ok true)
  )
)

(define-public (set-max-tokens (new-max uint))
  (begin
    (asserts! (> new-max u0) (err ERR-INVALID-UPDATE-PARAM))
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set max-tokens new-max)
    (ok true)
  )
)

(define-public (set-mint-fee (new-fee uint))
  (begin
    (asserts! (>= new-fee u0) (err ERR-INVALID-MINT-FEE))
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set mint-fee new-fee)
    (ok true)
  )
)

(define-public (set-soulbound-enabled (enabled bool))
  (begin
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set soulbound-enabled enabled)
    (ok true)
  )
)

(define-public (set-royalty-rate (new-rate uint))
  (begin
    (asserts! (and (>= new-rate u0) (<= new-rate u10)) (err ERR-INVALID-ROYALTY))
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set royalty-rate new-rate)
    (ok true)
  )
)

(define-public (mint-badge
  (recipient principal)
  (action-type (string-utf8 50))
  (level uint)
  (description (string-utf8 200))
  (image-uri (string-ascii 256))
  (category (string-utf8 50))
  (location (optional (string-utf8 100)))
  (verifier (optional principal))
  (soulbound bool)
  (expiry (optional uint))
)
  (let (
        (next-id (var-get next-token-id))
        (current-max (var-get max-tokens))
        (authority (var-get authority-contract))
      )
    (asserts! (< next-id current-max) (err ERR-MAX-TOKENS-EXCEEDED))
    (try! (validate-action-type action-type))
    (try! (validate-level level))
    (try! (validate-description description))
    (try! (validate-image-uri image-uri))
    (try! (validate-category category))
    (try! (validate-location location))
    (try! (validate-verifier verifier))
    (try! (validate-soulbound soulbound))
    (try! (validate-expiry expiry))
    (asserts! (is-none (map-get? tokens next-id)) (err ERR-TOKEN-ALREADY-EXISTS))
    (let ((authority-recipient (unwrap! authority (err ERR-AUTHORITY-NOT-VERIFIED))))
      (try! (stx-transfer? (var-get mint-fee) tx-sender authority-recipient))
    )
    (map-set tokens next-id { owner: recipient })
    (map-set token-metadata next-id
      {
        action-type: action-type,
        level: level,
        issue-date: block-height,
        issuer: tx-sender,
        description: description,
        image-uri: image-uri,
        status: true,
        expiry: expiry,
        category: category,
        location: location,
        verifier: verifier,
        soulbound: soulbound
      }
    )
    (var-set next-token-id (+ next-id u1))
    (print { event: "badge-minted", id: next-id, recipient: recipient })
    (ok next-id)
  )
)

(define-public (transfer-badge (id uint) (recipient principal))
  (let ((token (map-get? tokens id))
        (meta (map-get? token-metadata id)))
    (match token t
      (match meta m
        (begin
          (asserts! (is-eq (get owner t) tx-sender) (err ERR-NOT-AUTHORIZED))
          (asserts! (not (get soulbound m)) (err ERR-TRANSFER-NOT-ALLOWED))
          (asserts! (var-get soulbound-enabled) (err ERR-TRANSFER-NOT-ALLOWED))
          (map-set tokens id { owner: recipient })
          (print { event: "badge-transferred", id: id, from: tx-sender, to: recipient })
          (ok true)
        )
        (err ERR-TOKEN-NOT-FOUND)
      )
      (err ERR-TOKEN-NOT-FOUND)
    )
  )
)

(define-public (update-badge
  (id uint)
  (new-level uint)
  (new-description (string-utf8 200))
)
  (let ((token (map-get? tokens id))
        (meta (map-get? token-metadata id)))
    (match token t
      (match meta m
        (begin
          (asserts! (is-eq (get owner t) tx-sender) (err ERR-NOT-AUTHORIZED))
          (try! (validate-level new-level))
          (try! (validate-description new-description))
          (map-set token-metadata id
            {
              action-type: (get action-type m),
              level: new-level,
              issue-date: (get issue-date m),
              issuer: (get issuer m),
              description: new-description,
              image-uri: (get image-uri m),
              status: (get status m),
              expiry: (get expiry m),
              category: (get category m),
              location: (get location m),
              verifier: (get verifier m),
              soulbound: (get soulbound m)
            }
          )
          (map-set token-updates id
            {
              update-level: new-level,
              update-description: new-description,
              update-timestamp: block-height,
              updater: tx-sender
            }
          )
          (print { event: "badge-updated", id: id })
          (ok true)
        )
        (err ERR-TOKEN-NOT-FOUND)
      )
      (err ERR-TOKEN-NOT-FOUND)
    )
  )
)

(define-public (burn-badge (id uint))
  (let ((token (map-get? tokens id))
        (meta (map-get? token-metadata id)))
    (match token t
      (match meta m
        (begin
          (asserts! (is-eq (get owner t) tx-sender) (err ERR-NOT-AUTHORIZED))
          (map-delete tokens id)
          (map-delete token-metadata id)
          (map-delete token-updates id)
          (print { event: "badge-burned", id: id })
          (ok true)
        )
        (err ERR-TOKEN-NOT-FOUND)
      )
      (err ERR-TOKEN-NOT-FOUND)
    )
  )
)

(define-public (get-token-count)
  (ok (var-get next-token-id))
)

(define-public (check-token-existence (id uint))
  (ok (is-token-minted id))
)