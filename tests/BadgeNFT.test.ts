import { describe, it, expect, beforeEach } from "vitest";
import { stringUtf8CV, uintCV, principalCV, optionalCV, boolCV, asciiCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_TOKEN_ID = 101;
const ERR_INVALID_METADATA = 102;
const ERR_INVALID_ACTION_TYPE = 103;
const ERR_INVALID_LEVEL = 104;
const ERR_INVALID_ISSUER = 105;
const ERR_TOKEN_ALREADY_EXISTS = 106;
const ERR_TOKEN_NOT_FOUND = 107;
const ERR_INVALID_TIMESTAMP = 108;
const ERR_AUTHORITY_NOT_VERIFIED = 109;
const ERR_INVALID_DESCRIPTION = 110;
const ERR_INVALID_IMAGE_URI = 111;
const ERR_TRANSFER_NOT_ALLOWED = 112;
const ERR_INVALID_UPDATE_PARAM = 113;
const ERR_MAX_TOKENS_EXCEEDED = 114;
const ERR_INVALID_STATUS = 115;
const ERR_INVALID_EXPIRY = 116;
const ERR_INVALID_CATEGORY = 117;
const ERR_INVALID_LOCATION = 118;
const ERR_INVALID_VERIFIER = 119;
const ERR_INVALID_OWNER = 120;
const ERR_INVALID_SOULBOUND = 121;
const ERR_INVALID_UPGRADE = 122;
const ERR_INVALID_BURN = 123;
const ERR_INVALID_MINT_FEE = 124;
const ERR_INVALID_ROYALTY = 125;

interface Token {
  owner: string;
}

interface TokenMetadata {
  actionType: string;
  level: number;
  issueDate: number;
  issuer: string;
  description: string;
  imageUri: string;
  status: boolean;
  expiry: number | null;
  category: string;
  location: string | null;
  verifier: string | null;
  soulbound: boolean;
}

interface TokenUpdate {
  updateLevel: number;
  updateDescription: string;
  updateTimestamp: number;
  updater: string;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class BadgeNFTMock {
  state: {
    nextTokenId: number;
    maxTokens: number;
    mintFee: number;
    authorityContract: string | null;
    soulboundEnabled: boolean;
    royaltyRate: number;
    tokens: Map<number, Token>;
    tokenMetadata: Map<number, TokenMetadata>;
    tokenUpdates: Map<number, TokenUpdate>;
  } = {
    nextTokenId: 0,
    maxTokens: 100000,
    mintFee: 500,
    authorityContract: null,
    soulboundEnabled: true,
    royaltyRate: 5,
    tokens: new Map(),
    tokenMetadata: new Map(),
    tokenUpdates: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";
  authorities: Set<string> = new Set(["ST1TEST"]);
  stxTransfers: Array<{ amount: number; from: string; to: string | null }> = [];

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextTokenId: 0,
      maxTokens: 100000,
      mintFee: 500,
      authorityContract: null,
      soulboundEnabled: true,
      royaltyRate: 5,
      tokens: new Map(),
      tokenMetadata: new Map(),
      tokenUpdates: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
    this.authorities = new Set(["ST1TEST"]);
    this.stxTransfers = [];
  }

  setAuthorityContract(contractPrincipal: string): Result<boolean> {
    if (contractPrincipal === "SP000000000000000000002Q6VF78") {
      return { ok: false, value: false };
    }
    if (this.state.authorityContract !== null) {
      return { ok: false, value: false };
    }
    this.state.authorityContract = contractPrincipal;
    return { ok: true, value: true };
  }

  setMintFee(newFee: number): Result<boolean> {
    if (newFee < 0) return { ok: false, value: false };
    if (!this.state.authorityContract) return { ok: false, value: false };
    this.state.mintFee = newFee;
    return { ok: true, value: true };
  }

  setSoulboundEnabled(enabled: boolean): Result<boolean> {
    if (!this.state.authorityContract) return { ok: false, value: false };
    this.state.soulboundEnabled = enabled;
    return { ok: true, value: true };
  }

  mintBadge(
    recipient: string,
    actionType: string,
    level: number,
    description: string,
    imageUri: string,
    category: string,
    location: string | null,
    verifier: string | null,
    soulbound: boolean,
    expiry: number | null
  ): Result<number> {
    if (this.state.nextTokenId >= this.state.maxTokens) return { ok: false, value: ERR_MAX_TOKENS_EXCEEDED };
    if (!actionType || actionType.length > 50) return { ok: false, value: ERR_INVALID_ACTION_TYPE };
    if (level < 1 || level > 10) return { ok: false, value: ERR_INVALID_LEVEL };
    if (description.length > 200) return { ok: false, value: ERR_INVALID_DESCRIPTION };
    if (imageUri.length > 256) return { ok: false, value: ERR_INVALID_IMAGE_URI };
    if (!["voting", "volunteering", "activism"].includes(category)) return { ok: false, value: ERR_INVALID_CATEGORY };
    if (location && location.length > 100) return { ok: false, value: ERR_INVALID_LOCATION };
    if (expiry && expiry <= this.blockHeight) return { ok: false, value: ERR_INVALID_EXPIRY };
    if (this.state.tokens.has(this.state.nextTokenId)) return { ok: false, value: ERR_TOKEN_ALREADY_EXISTS };
    if (!this.state.authorityContract) return { ok: false, value: ERR_AUTHORITY_NOT_VERIFIED };

    this.stxTransfers.push({ amount: this.state.mintFee, from: this.caller, to: this.state.authorityContract });

    const id = this.state.nextTokenId;
    const token: Token = { owner: recipient };
    const metadata: TokenMetadata = {
      actionType,
      level,
      issueDate: this.blockHeight,
      issuer: this.caller,
      description,
      imageUri,
      status: true,
      expiry,
      category,
      location,
      verifier,
      soulbound,
    };
    this.state.tokens.set(id, token);
    this.state.tokenMetadata.set(id, metadata);
    this.state.nextTokenId++;
    return { ok: true, value: id };
  }

  getTokenOwner(id: number): Token | null {
    return this.state.tokens.get(id) || null;
  }

  getTokenMetadata(id: number): TokenMetadata | null {
    return this.state.tokenMetadata.get(id) || null;
  }

  transferBadge(id: number, recipient: string): Result<boolean> {
    const token = this.state.tokens.get(id);
    const meta = this.state.tokenMetadata.get(id);
    if (!token || !meta) return { ok: false, value: false };
    if (token.owner !== this.caller) return { ok: false, value: false };
    if (meta.soulbound || !this.state.soulboundEnabled) return { ok: false, value: false };
    this.state.tokens.set(id, { owner: recipient });
    return { ok: true, value: true };
  }

  updateBadge(id: number, newLevel: number, newDescription: string): Result<boolean> {
    const token = this.state.tokens.get(id);
    const meta = this.state.tokenMetadata.get(id);
    if (!token || !meta) return { ok: false, value: false };
    if (token.owner !== this.caller) return { ok: false, value: false };
    if (newLevel < 1 || newLevel > 10) return { ok: false, value: false };
    if (newDescription.length > 200) return { ok: false, value: false };
    const updatedMeta: TokenMetadata = {
      ...meta,
      level: newLevel,
      description: newDescription,
    };
    this.state.tokenMetadata.set(id, updatedMeta);
    this.state.tokenUpdates.set(id, {
      updateLevel: newLevel,
      updateDescription: newDescription,
      updateTimestamp: this.blockHeight,
      updater: this.caller,
    });
    return { ok: true, value: true };
  }

  burnBadge(id: number): Result<boolean> {
    const token = this.state.tokens.get(id);
    const meta = this.state.tokenMetadata.get(id);
    if (!token || !meta) return { ok: false, value: false };
    if (token.owner !== this.caller) return { ok: false, value: false };
    this.state.tokens.delete(id);
    this.state.tokenMetadata.delete(id);
    this.state.tokenUpdates.delete(id);
    return { ok: true, value: true };
  }

  getTokenCount(): Result<number> {
    return { ok: true, value: this.state.nextTokenId };
  }

  checkTokenExistence(id: number): Result<boolean> {
    return { ok: true, value: this.state.tokens.has(id) };
  }
}

describe("BadgeNFT", () => {
  let contract: BadgeNFTMock;

  beforeEach(() => {
    contract = new BadgeNFTMock();
    contract.reset();
  });

  it("mints a badge successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.mintBadge(
      "ST3RECIP",
      "Voting",
      1,
      "Participated in election",
      "https://example.com/image.png",
      "voting",
      "City Hall",
      "ST4VERIF",
      true,
      null
    );
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);

    const token = contract.getTokenOwner(0);
    expect(token?.owner).toBe("ST3RECIP");

    const meta = contract.getTokenMetadata(0);
    expect(meta?.actionType).toBe("Voting");
    expect(meta?.level).toBe(1);
    expect(meta?.description).toBe("Participated in election");
    expect(meta?.imageUri).toBe("https://example.com/image.png");
    expect(meta?.category).toBe("voting");
    expect(meta?.location).toBe("City Hall");
    expect(meta?.verifier).toBe("ST4VERIF");
    expect(meta?.soulbound).toBe(true);
    expect(meta?.expiry).toBe(null);
    expect(contract.stxTransfers).toEqual([{ amount: 500, from: "ST1TEST", to: "ST2TEST" }]);
  });

  it("rejects mint without authority contract", () => {
    const result = contract.mintBadge(
      "ST3RECIP",
      "Voting",
      1,
      "Participated in election",
      "https://example.com/image.png",
      "voting",
      "City Hall",
      "ST4VERIF",
      true,
      null
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_AUTHORITY_NOT_VERIFIED);
  });

  it("rejects invalid level", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.mintBadge(
      "ST3RECIP",
      "Voting",
      11,
      "Participated in election",
      "https://example.com/image.png",
      "voting",
      "City Hall",
      "ST4VERIF",
      true,
      null
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_LEVEL);
  });

  it("rejects invalid category", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.mintBadge(
      "ST3RECIP",
      "Voting",
      1,
      "Participated in election",
      "https://example.com/image.png",
      "invalid",
      "City Hall",
      "ST4VERIF",
      true,
      null
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_CATEGORY);
  });

  it("transfers a badge successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.mintBadge(
      "ST1TEST",
      "Voting",
      1,
      "Participated in election",
      "https://example.com/image.png",
      "voting",
      "City Hall",
      "ST4VERIF",
      false,
      null
    );
    const result = contract.transferBadge(0, "ST5NEW");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const token = contract.getTokenOwner(0);
    expect(token?.owner).toBe("ST5NEW");
  });

  it("rejects transfer of soulbound badge", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.mintBadge(
      "ST1TEST",
      "Voting",
      1,
      "Participated in election",
      "https://example.com/image.png",
      "voting",
      "City Hall",
      "ST4VERIF",
      true,
      null
    );
    const result = contract.transferBadge(0, "ST5NEW");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("updates a badge successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.mintBadge(
      "ST1TEST",
      "Voting",
      1,
      "Participated in election",
      "https://example.com/image.png",
      "voting",
      "City Hall",
      "ST4VERIF",
      true,
      null
    );
    const result = contract.updateBadge(0, 2, "Upgraded participation");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const meta = contract.getTokenMetadata(0);
    expect(meta?.level).toBe(2);
    expect(meta?.description).toBe("Upgraded participation");
    const update = contract.state.tokenUpdates.get(0);
    expect(update?.updateLevel).toBe(2);
    expect(update?.updateDescription).toBe("Upgraded participation");
    expect(update?.updater).toBe("ST1TEST");
  });

  it("rejects update by non-owner", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.mintBadge(
      "ST3RECIP",
      "Voting",
      1,
      "Participated in election",
      "https://example.com/image.png",
      "voting",
      "City Hall",
      "ST4VERIF",
      true,
      null
    );
    const result = contract.updateBadge(0, 2, "Upgraded participation");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("burns a badge successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.mintBadge(
      "ST1TEST",
      "Voting",
      1,
      "Participated in election",
      "https://example.com/image.png",
      "voting",
      "City Hall",
      "ST4VERIF",
      true,
      null
    );
    const result = contract.burnBadge(0);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const token = contract.getTokenOwner(0);
    expect(token).toBe(null);
    const meta = contract.getTokenMetadata(0);
    expect(meta).toBe(null);
  });

  it("rejects burn by non-owner", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.mintBadge(
      "ST3RECIP",
      "Voting",
      1,
      "Participated in election",
      "https://example.com/image.png",
      "voting",
      "City Hall",
      "ST4VERIF",
      true,
      null
    );
    const result = contract.burnBadge(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("sets mint fee successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.setMintFee(1000);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.mintFee).toBe(1000);
    contract.mintBadge(
      "ST3RECIP",
      "Voting",
      1,
      "Participated in election",
      "https://example.com/image.png",
      "voting",
      "City Hall",
      "ST4VERIF",
      true,
      null
    );
    expect(contract.stxTransfers).toEqual([{ amount: 1000, from: "ST1TEST", to: "ST2TEST" }]);
  });

  it("returns correct token count", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.mintBadge(
      "ST3RECIP",
      "Voting",
      1,
      "Participated in election",
      "https://example.com/image.png",
      "voting",
      "City Hall",
      "ST4VERIF",
      true,
      null
    );
    contract.mintBadge(
      "ST3RECIP",
      "Volunteering",
      2,
      "Helped in cleanup",
      "https://example.com/image2.png",
      "volunteering",
      null,
      null,
      false,
      1000
    );
    const result = contract.getTokenCount();
    expect(result.ok).toBe(true);
    expect(result.value).toBe(2);
  });

  it("checks token existence correctly", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.mintBadge(
      "ST3RECIP",
      "Voting",
      1,
      "Participated in election",
      "https://example.com/image.png",
      "voting",
      "City Hall",
      "ST4VERIF",
      true,
      null
    );
    const result = contract.checkTokenExistence(0);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const result2 = contract.checkTokenExistence(1);
    expect(result2.ok).toBe(true);
    expect(result2.value).toBe(false);
  });

  it("rejects mint with max tokens exceeded", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.state.maxTokens = 1;
    contract.mintBadge(
      "ST3RECIP",
      "Voting",
      1,
      "Participated in election",
      "https://example.com/image.png",
      "voting",
      "City Hall",
      "ST4VERIF",
      true,
      null
    );
    const result = contract.mintBadge(
      "ST3RECIP",
      "Volunteering",
      2,
      "Helped in cleanup",
      "https://example.com/image2.png",
      "volunteering",
      null,
      null,
      false,
      1000
    );
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MAX_TOKENS_EXCEEDED);
  });

  it("sets authority contract successfully", () => {
    const result = contract.setAuthorityContract("ST2TEST");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.authorityContract).toBe("ST2TEST");
  });

  it("rejects invalid authority contract", () => {
    const result = contract.setAuthorityContract("SP000000000000000000002Q6VF78");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });
});